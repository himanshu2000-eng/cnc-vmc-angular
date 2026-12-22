import { HttpBackend, HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { take } from 'rxjs/operators';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../../environments/environment';
import { isApiSuccess } from '../utils/api-error.util';
import { AuthService } from './auth.service';
import { CloakroomInviteEntityType } from './cloakroom-invite.service';
import { ToastService } from './toast.service';

export interface ChatTargetUser {
  user_id: number;
  email: string;
  display_name?: string | null;
  avatar_url?: string | null;
  role?: string | null;
}

export interface ChatContextData {
  is_target_connected: boolean;
  is_sender_connected: boolean;
  workspace_id?: number;
  workspace_name?: string | null;
  conversation_id?: number | null;
  unread_count?: number;
  sender_user_id?: number | null;
  target_user?: ChatTargetUser | null;
  cloakroom_token?: string | null;
  cloakroom_api_url?: string | null;
}

export interface ChatContextResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: ChatContextData | null;
}

export interface WorkspaceChatSessionData {
  is_station_enabled: boolean;
  is_connected: boolean;
  workspace_id?: number;
  workspace_name?: string | null;
  user_id?: number | null;
  role?: string | null;
  total_unread_count?: number;
  is_target_connected?: boolean | null;
  conversation_id?: number | null;
  cloakroom_token?: string | null;
  cloakroom_api_url?: string | null;
  cloakroom_web_url?: string | null;
}

export interface WorkspaceChatSessionResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: WorkspaceChatSessionData | null;
}

export interface ChatAttachmentItem {
  file_id: number;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  attachment_id?: number | null;
  file_path?: string | null;
  url?: string | null;
}

export interface ChatMessageItem {
  id: number;
  workspace_id?: number;
  conversation_id?: number | null;
  sender_id?: number | null;
  sender_name?: string | null;
  sender_avatar_url?: string | null;
  content?: string | null;
  content_type?: string;
  is_edited?: boolean;
  is_deleted?: boolean;
  attachments?: ChatAttachmentItem[] | null;
  created_at?: string | null;
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly fsHttp = inject(HttpClient);
  private readonly rawHttp = new HttpClient(inject(HttpBackend));
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly overlayOpen = signal(false);
  readonly workspaceSession = signal<WorkspaceChatSessionData | null>(null);
  readonly unreadCount = signal(0);
  readonly isOpeningDm = signal(false);
  readonly pendingConversationId = signal<string | null>(null);

  private readonly openConversationSubject = new Subject<string>();
  readonly openConversation$ = this.openConversationSubject.asObservable();

  readonly isStationEnabled = computed(() => Boolean(this.workspaceSession()?.is_station_enabled));

  readonly isStationChatActive = computed(() => {
    const sess = this.workspaceSession();
    return Boolean(
      this.authService.canChat() &&
        sess?.is_station_enabled &&
        sess?.is_connected &&
        sess?.cloakroom_token &&
        sess?.workspace_id,
    );
  });

  getChatContext(targetEmail: string, entityType: CloakroomInviteEntityType): Observable<ChatContextResponse> {
    return this.fsHttp.get<ChatContextResponse>(`${environment.endpointUrl}cloakroom-chat-context`, {
      params: { target_email: targetEmail, entity_type: entityType },
    });
  }

  getWorkspaceSession(targetEmail?: string): Observable<WorkspaceChatSessionResponse> {
    let params = new HttpParams();
    if (targetEmail && targetEmail.trim()) {
      params = params.set('target_email', targetEmail.trim().toLowerCase());
    }
    return this.fsHttp.get<WorkspaceChatSessionResponse>(`${environment.endpointUrl}cloakroom-workspace-session`, {
      params,
    });
  }

  refreshWorkspaceSession(): void {
    if (!this.authService.canChat() && !this.authService.canInviteToChat()) {
      this.clearWorkspaceSession();
      return;
    }

    this.getWorkspaceSession()
      .pipe(take(1))
      .subscribe({
        next: (res) => {
          if (!isApiSuccess(res) || !res.data) {
            this.clearWorkspaceSession();
            return;
          }
          this.workspaceSession.set(res.data);
          this.unreadCount.set(Math.max(0, Number(res.data.total_unread_count || 0)));
        },
        error: () => {
          this.clearWorkspaceSession();
        },
      });
  }

  clearWorkspaceSession(): void {
    this.workspaceSession.set(null);
    this.unreadCount.set(0);
    this.overlayOpen.set(false);
    this.pendingConversationId.set(null);
  }

  openOverlay(): void {
    if (!this.isStationChatActive()) return;
    this.overlayOpen.set(true);
  }

  closeOverlay(): void {
    this.overlayOpen.set(false);
  }

  toggleOverlay(): void {
    if (!this.isStationChatActive()) return;
    this.overlayOpen.update((v) => !v);
  }

  setUnreadCount(count: number): void {
    this.unreadCount.set(Math.max(0, Math.floor(Number(count) || 0)));
  }

  consumePendingConversationId(): string | null {
    const convId = this.pendingConversationId();
    this.pendingConversationId.set(null);
    return convId;
  }

  /** Opens the global Cloakroom phone overlay directly inside the DM conversation for targetEmail. */
  openDirectMessageInOverlay(targetEmail: string): void {
    const cleanEmail = (targetEmail || '').trim().toLowerCase();
    if (!cleanEmail || !this.authService.canChat() || this.isOpeningDm()) {
      return;
    }

    this.isOpeningDm.set(true);
    this.getWorkspaceSession(cleanEmail)
      .pipe(take(1))
      .subscribe({
        next: (res) => {
          this.isOpeningDm.set(false);
          const data = isApiSuccess(res) ? res.data : null;
          if (!data || !data.is_station_enabled || !data.is_connected || !data.cloakroom_token) {
            this.toastService.warning('Cloakroom chat is not active for your account on this station.');
            return;
          }

          this.workspaceSession.set(data);
          this.unreadCount.set(Math.max(0, Number(data.total_unread_count || 0)));

          if (!data.is_target_connected || !data.conversation_id) {
            this.toastService.warning('This user has not accepted their Cloakroom workspace invitation yet.');
            return;
          }

          const convId = String(data.conversation_id);
          this.pendingConversationId.set(convId);
          this.overlayOpen.set(true);
          this.openConversationSubject.next(convId);
        },
        error: () => {
          this.isOpeningDm.set(false);
          this.toastService.error('Unable to open Cloakroom conversation.');
        },
      });
  }

  connectSocket(apiUrl: string, token: string): Socket {
    return io(apiUrl.replace(/\/$/, ''), {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      auth: { token },
    });
  }

  private buildCloakroomHeaders(token: string, workspaceId: number): HttpHeaders {
    return new HttpHeaders({
      'login-token': token,
      'workspace-id': String(workspaceId),
    });
  }

  getMessages(
    apiUrl: string,
    token: string,
    workspaceId: number,
    conversationId: number,
    limit = 50,
  ): Observable<{ status?: boolean; data?: { messages?: ChatMessageItem[] } }> {
    return this.rawHttp.get<{ status?: boolean; data?: { messages?: ChatMessageItem[] } }>(
      `${apiUrl.replace(/\/$/, '')}/get-messages`,
      {
        headers: this.buildCloakroomHeaders(token, workspaceId),
        params: { conversation_id: String(conversationId), limit: String(limit) },
      },
    );
  }
}
