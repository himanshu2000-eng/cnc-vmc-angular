import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { environment } from '../../../environments/environment';

export type CloakroomInviteEntityType = 'user' | 'customer' | 'vendor';
export type CloakroomInviteRole = 'member' | 'manager' | 'owner' | 'anonymous_member';

export interface SendCloakroomInviteRequest {
  mobile_user_id?: number;
  email: string;
  entity_type: CloakroomInviteEntityType;
  role?: CloakroomInviteRole;
}

export interface SendCloakroomInviteResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: {
    successful_invites?: Array<{ email: string; role: string; invite_id?: number }>;
    failed_invites?: Array<{ email: string; message: string; code?: number }>;
  };
}

export interface RemoveCloakroomMemberRequest {
  mobile_user_id?: number;
  email?: string;
  entity_type: CloakroomInviteEntityType;
}

export interface RemoveCloakroomMemberResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: {
    email?: string;
    is_cloakroom_invited?: boolean;
  };
}

export interface SyncCloakroomMemberStatusResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: {
    statuses?: Record<
      string,
      {
        is_active_member: boolean;
        is_deactivated?: boolean;
        is_chat_active?: boolean;
        has_pending_invite: boolean;
        is_invited_or_connected: boolean;
      }
    >;
  };
}

export interface ToggleCloakroomMemberActiveRequest {
  mobile_user_id?: number;
  email?: string;
  entity_type: CloakroomInviteEntityType;
  is_active: boolean;
}

export interface ToggleCloakroomMemberActiveResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: {
    email?: string;
    is_chat_active?: boolean;
    is_deactivated?: boolean;
  };
}

@Injectable({ providedIn: 'root' })
export class CloakroomInviteService {
  private readonly http = inject(HttpClient);

  private readonly memberRemovedSubject = new Subject<{ email: string; workspaceId?: number }>();
  readonly memberRemoved$ = this.memberRemovedSubject.asObservable();

  private readonly memberStatusChangedSubject = new Subject<{
    email: string;
    isActive: boolean;
    workspaceId?: number;
  }>();
  readonly memberStatusChanged$ = this.memberStatusChangedSubject.asObservable();

  sendWorkspaceInvite(payload: SendCloakroomInviteRequest): Observable<SendCloakroomInviteResponse> {
    return this.http.post<SendCloakroomInviteResponse>(
      `${environment.endpointUrl}send-cloakroom-workspace-invite`,
      payload,
    );
  }

  removeWorkspaceMember(payload: RemoveCloakroomMemberRequest): Observable<RemoveCloakroomMemberResponse> {
    return this.http.post<RemoveCloakroomMemberResponse>(
      `${environment.endpointUrl}remove-cloakroom-workspace-member`,
      payload,
    );
  }

  syncMemberStatuses(emails: string[]): Observable<SyncCloakroomMemberStatusResponse> {
    return this.http.post<SyncCloakroomMemberStatusResponse>(
      `${environment.endpointUrl}sync-cloakroom-member-status`,
      { emails },
    );
  }

  toggleMemberActive(payload: ToggleCloakroomMemberActiveRequest): Observable<ToggleCloakroomMemberActiveResponse> {
    return this.http.post<ToggleCloakroomMemberActiveResponse>(
      `${environment.endpointUrl}toggle-cloakroom-member-active`,
      payload,
    );
  }

  notifyMemberRemoved(email: string, workspaceId?: number): void {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) return;
    this.memberRemovedSubject.next({ email: cleanEmail, workspaceId });
  }

  notifyMemberStatusChanged(email: string, isActive: boolean, workspaceId?: number): void {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) return;
    this.memberStatusChangedSubject.next({ email: cleanEmail, isActive, workspaceId });
  }
}
