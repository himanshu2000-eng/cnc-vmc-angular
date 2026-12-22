import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import type { Socket } from 'socket.io-client';
import { combineLatest, distinctUntilChanged } from 'rxjs';
import { take } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';
import { ChatService, WorkspaceChatSessionData } from '../../../core/services/chat.service';
import { CloakroomInviteService } from '../../../core/services/cloakroom-invite.service';
import { isApiSuccess } from '../../../core/utils/api-error.util';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';

@Component({
  selector: 'app-global-cloakroom-overlay',
  standalone: false,
  templateUrl: './global-cloakroom-overlay.component.html',
  styleUrl: './global-cloakroom-overlay.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlobalCloakroomOverlayComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly topbarService = inject(TopbarService);
  private readonly chatService = inject(ChatService);
  private readonly cloakroomInviteService = inject(CloakroomInviteService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('cloakroomIframe') private cloakroomIframe?: ElementRef<HTMLIFrameElement>;

  private static readonly MOBILE_BREAKPOINT_PX = 768;
  private static readonly FAB_SIZE_PX = 56;
  private static readonly EDGE_MARGIN_PX = 12;
  private static readonly DEFAULT_EDGE_OFFSET_PX = 24;
  private static readonly FRAME_GAP_PX = 12;
  private static readonly FRAME_MAX_WIDTH_PX = 390;
  private static readonly FRAME_MAX_HEIGHT_PX = 690;
  private static readonly DRAG_THRESHOLD_PX = 5;
  private static readonly POSITION_STORAGE_KEY = 'fs_cloakroom_overlay_pos';

  readonly isDesktopViewport = signal(
    typeof window === 'undefined'
      ? true
      : window.innerWidth > GlobalCloakroomOverlayComponent.MOBILE_BREAKPOINT_PX,
  );
  readonly canShowIcon = computed(
    () => this.chatService.isStationChatActive() && this.isDesktopViewport(),
  );
  readonly isOpen = this.chatService.overlayOpen;
  readonly session = this.chatService.workspaceSession;
  readonly unreadCount = this.chatService.unreadCount;

  readonly hasMountedIframe = signal(false);
  readonly isIframeReady = signal(false);
  readonly iframeSafeUrl = signal<SafeResourceUrl | null>(null);
  readonly isDragging = signal(false);
  readonly fabPosition = signal<{ left: number; top: number }>(this.getInitialFabPosition());
  readonly framePosition = computed(() => this.computeFramePosition(this.fabPosition()));

  private suppressNextFabClick = false;
  private activeDragCleanup: (() => void) | null = null;

  readonly unreadBadgeText = computed(() => {
    const count = this.unreadCount();
    if (count <= 0) return '';
    return count > 3 ? '4+' : String(count);
  });

  readonly workspaceTitle = computed(() => {
    const wsName = this.session()?.workspace_name?.trim();
    return wsName ? `Cloakroom · ${wsName}` : 'Cloakroom';
  });

  private backgroundSocket: Socket | null = null;
  private backgroundSocketToken: string | null = null;
  private mountedWorkspaceId: number | null = null;
  private allowedOrigin = '';

  constructor() {
    effect(() => {
      const open = this.isOpen();
      const active = this.canShowIcon();
      const sess = this.session();

      if (open && active && sess?.workspace_id) {
        this.ensureIframeMounted(sess);
        this.teardownBackgroundSocket();
      } else if (!open && active && sess && !this.hasMountedIframe()) {
        this.ensureBackgroundUnreadSocket(sess);
      } else if (!active) {
        this.teardownBackgroundSocket();
        this.hasMountedIframe.set(false);
        this.isIframeReady.set(false);
        this.iframeSafeUrl.set(null);
        this.mountedWorkspaceId = null;
      }

      if (this.hasMountedIframe() && this.isIframeReady()) {
        this.postToIframe({
          type: 'CLOAKROOM_EMBED_VISIBILITY',
          visible: Boolean(open && active),
        });
      }
    });

    effect(() => {
      const sess = this.session();
      if (
        this.hasMountedIframe() &&
        this.isIframeReady() &&
        sess?.workspace_id &&
        this.mountedWorkspaceId !== null &&
        sess.workspace_id !== this.mountedWorkspaceId
      ) {
        this.mountedWorkspaceId = sess.workspace_id;
        this.postToIframe({
          type: 'CLOAKROOM_SWITCH_WORKSPACE',
          workspaceId: String(sess.workspace_id),
          token: sess.cloakroom_token,
          conversationId: this.chatService.consumePendingConversationId(),
        });
      }
    });

    this.destroyRef.onDestroy(() => {
      this.activeDragCleanup?.();
      this.teardownBackgroundSocket();
      this.chatService.clearWorkspaceSession();
    });

    if (typeof window !== 'undefined') {
      const onResize = () => {
        this.fabPosition.set(this.clampFabPosition(this.fabPosition().left, this.fabPosition().top));
      };
      window.addEventListener('resize', onResize);
      this.destroyRef.onDestroy(() => window.removeEventListener('resize', onResize));
    }

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mediaQuery = window.matchMedia(
        `(max-width: ${GlobalCloakroomOverlayComponent.MOBILE_BREAKPOINT_PX}px)`,
      );
      const syncViewport = (isMobile: boolean) => {
        this.isDesktopViewport.set(!isMobile);
        if (isMobile && this.isOpen()) {
          this.chatService.closeOverlay();
        }
      };
      syncViewport(mediaQuery.matches);
      const onMediaChange = (event: MediaQueryListEvent) => syncViewport(event.matches);
      mediaQuery.addEventListener('change', onMediaChange);
      this.destroyRef.onDestroy(() => {
        mediaQuery.removeEventListener('change', onMediaChange);
      });
    }
  }

  ngOnInit(): void {
    combineLatest([
      this.topbarService.selectedIndustry$,
    ])
      .pipe(
        distinctUntilChanged(([prev], [curr]) => prev === curr),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(([stationId]) => {
        if (!stationId || (!this.authService.canChat() && !this.authService.canInviteToChat())) {
          this.chatService.clearWorkspaceSession();
          return;
        }
        this.chatService.refreshWorkspaceSession();
      });

    this.chatService.openConversation$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((conversationId) => {
        if (this.hasMountedIframe() && this.isIframeReady()) {
          this.chatService.consumePendingConversationId();
          this.postToIframe({
            type: 'CLOAKROOM_OPEN_CONVERSATION',
            conversationId,
          });
        }
      });

    if (typeof window !== 'undefined') {
      const onMessage = (event: MessageEvent): void => this.handleIframeMessage(event);
      window.addEventListener('message', onMessage);
      this.destroyRef.onDestroy(() => window.removeEventListener('message', onMessage));
    }
  }

  onFabClick(): void {
    if (this.suppressNextFabClick) {
      this.suppressNextFabClick = false;
      return;
    }
    this.chatService.toggleOverlay();
  }

  closeOverlay(): void {
    this.chatService.closeOverlay();
  }

  onFabPointerDown(event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    this.startDrag(event, true);
  }

  onHeaderPointerDown(event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target?.closest('button')) {
      return;
    }
    this.startDrag(event, false);
  }

  private startDrag(event: PointerEvent, isFabSource: boolean): void {
    if (typeof window === 'undefined') {
      return;
    }

    this.activeDragCleanup?.();

    const startClientX = event.clientX;
    const startClientY = event.clientY;
    const startFab = this.fabPosition();
    let hasMovedPastThreshold = false;

    const onPointerMove = (moveEvent: PointerEvent): void => {
      const dx = moveEvent.clientX - startClientX;
      const dy = moveEvent.clientY - startClientY;

      if (!hasMovedPastThreshold) {
        if (Math.hypot(dx, dy) < GlobalCloakroomOverlayComponent.DRAG_THRESHOLD_PX) {
          return;
        }
        hasMovedPastThreshold = true;
        this.isDragging.set(true);
      }

      const nextPos = this.clampFabPosition(startFab.left + dx, startFab.top + dy);
      this.fabPosition.set(nextPos);
    };

    const cleanup = (): void => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      this.activeDragCleanup = null;
    };

    const onPointerUp = (): void => {
      cleanup();
      if (hasMovedPastThreshold) {
        this.isDragging.set(false);
        this.persistFabPosition(this.fabPosition());
        if (isFabSource) {
          this.suppressNextFabClick = true;
          window.setTimeout(() => {
            this.suppressNextFabClick = false;
          }, 0);
        }
      }
    };

    this.activeDragCleanup = cleanup;
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  }

  private getInitialFabPosition(): { left: number; top: number } {
    if (typeof window === 'undefined') {
      return { left: 0, top: 0 };
    }

    const defaultLeft =
      window.innerWidth -
      GlobalCloakroomOverlayComponent.DEFAULT_EDGE_OFFSET_PX -
      GlobalCloakroomOverlayComponent.FAB_SIZE_PX;
    const defaultTop =
      window.innerHeight -
      GlobalCloakroomOverlayComponent.DEFAULT_EDGE_OFFSET_PX -
      GlobalCloakroomOverlayComponent.FAB_SIZE_PX;

    try {
      const raw = window.localStorage.getItem(GlobalCloakroomOverlayComponent.POSITION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { left?: unknown; top?: unknown };
        if (typeof parsed.left === 'number' && typeof parsed.top === 'number') {
          return this.clampFabPosition(parsed.left, parsed.top);
        }
      }
    } catch {
      // Ignore invalid persisted position
    }

    return this.clampFabPosition(defaultLeft, defaultTop);
  }

  private persistFabPosition(pos: { left: number; top: number }): void {
    try {
      window.localStorage.setItem(
        GlobalCloakroomOverlayComponent.POSITION_STORAGE_KEY,
        JSON.stringify(pos),
      );
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  private clampFabPosition(left: number, top: number): { left: number; top: number } {
    if (typeof window === 'undefined') {
      return { left, top };
    }
    const min = GlobalCloakroomOverlayComponent.EDGE_MARGIN_PX;
    const maxLeft = Math.max(
      min,
      window.innerWidth - GlobalCloakroomOverlayComponent.FAB_SIZE_PX - min,
    );
    const maxTop = Math.max(
      min,
      window.innerHeight - GlobalCloakroomOverlayComponent.FAB_SIZE_PX - min,
    );
    return {
      left: Math.min(Math.max(left, min), maxLeft),
      top: Math.min(Math.max(top, min), maxTop),
    };
  }

  private computeFramePosition(fabPos: { left: number; top: number }): { left: number; top: number } {
    if (typeof window === 'undefined') {
      return { left: 0, top: 0 };
    }
    const margin = GlobalCloakroomOverlayComponent.EDGE_MARGIN_PX;
    const gap = GlobalCloakroomOverlayComponent.FRAME_GAP_PX;
    const fabSize = GlobalCloakroomOverlayComponent.FAB_SIZE_PX;
    const frameWidth = Math.min(
      GlobalCloakroomOverlayComponent.FRAME_MAX_WIDTH_PX,
      window.innerWidth - 32,
    );
    const frameHeight = Math.min(
      GlobalCloakroomOverlayComponent.FRAME_MAX_HEIGHT_PX,
      window.innerHeight - 108,
    );

    const alignRightLeft = fabPos.left + fabSize - frameWidth;
    const preferredLeft = alignRightLeft >= margin ? alignRightLeft : fabPos.left;
    const maxLeft = Math.max(margin, window.innerWidth - frameWidth - margin);
    const left = Math.min(Math.max(preferredLeft, margin), maxLeft);

    const aboveTop = fabPos.top - gap - frameHeight;
    const belowTop = fabPos.top + fabSize + gap;
    const preferredTop = aboveTop >= margin ? aboveTop : belowTop;
    const maxTop = Math.max(margin, window.innerHeight - frameHeight - margin);
    const top = Math.min(Math.max(preferredTop, margin), maxTop);

    return { left, top };
  }

  reloadIframe(): void {
    const sess = this.session();
    if (!sess?.workspace_id) return;
    this.isIframeReady.set(false);
    const url = this.buildEmbedUrl(sess);
    this.iframeSafeUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(url));
  }

  private resolveCloakroomWebBase(sess: WorkspaceChatSessionData): string {
    const raw = (environment.cloakroomWebUrl || sess.cloakroom_web_url || '').trim();
    return raw.replace(/\/$/, '');
  }

  private buildEmbedUrl(sess: WorkspaceChatSessionData): string {
    const base = this.resolveCloakroomWebBase(sess);
    try {
      this.allowedOrigin = new URL(base).origin;
    } catch {
      this.allowedOrigin = '';
    }
    const params = new URLSearchParams();
    if (sess.workspace_id) {
      params.set('workspace_id', String(sess.workspace_id));
    }
    params.set('t', String(Date.now()));
    return `${base}/fs-embed?${params.toString()}`;
  }

  private ensureIframeMounted(sess: WorkspaceChatSessionData): void {
    if (this.hasMountedIframe()) return;
    this.mountedWorkspaceId = sess.workspace_id ?? null;
    this.isIframeReady.set(false);
    const url = this.buildEmbedUrl(sess);
    this.iframeSafeUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(url));
    this.hasMountedIframe.set(true);
  }

  private handleIframeMessage(event: MessageEvent): void {
    const iframeWin = this.cloakroomIframe?.nativeElement?.contentWindow;
    if (!iframeWin || event.source !== iframeWin) return;
    if (this.allowedOrigin && event.origin !== this.allowedOrigin) return;

    const payload = event.data;
    if (!payload || typeof payload !== 'object') return;

    if (payload.type === 'CLOAKROOM_EMBED_READY') {
      this.isIframeReady.set(true);
      const sess = this.session();
      if (sess?.cloakroom_token && sess?.workspace_id) {
        this.mountedWorkspaceId = sess.workspace_id;
        this.postToIframe({
          type: 'CLOAKROOM_EMBED_AUTH',
          token: sess.cloakroom_token,
          workspaceId: String(sess.workspace_id),
          conversationId: this.chatService.consumePendingConversationId(),
        });
      }
      return;
    }

    if (payload.type === 'CLOAKROOM_UNREAD_COUNT') {
      this.chatService.setUnreadCount(Number(payload.count || 0));
      return;
    }

    if (payload.type === 'CLOAKROOM_SESSION_EXPIRED') {
      this.chatService
        .getWorkspaceSession()
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe((res) => {
          if (isApiSuccess(res) && res.data?.cloakroom_token && res.data?.workspace_id) {
            this.chatService.workspaceSession.set(res.data);
            this.postToIframe({
              type: 'CLOAKROOM_EMBED_AUTH',
              token: res.data.cloakroom_token,
              workspaceId: String(res.data.workspace_id),
              conversationId: this.chatService.consumePendingConversationId(),
            });
          }
        });
    }
  }

  private postToIframe(message: Record<string, unknown>): void {
    const iframeWin = this.cloakroomIframe?.nativeElement?.contentWindow;
    if (!iframeWin || !this.allowedOrigin) return;
    iframeWin.postMessage(message, this.allowedOrigin);
  }

  private ensureBackgroundUnreadSocket(sess: WorkspaceChatSessionData): void {
    const token = sess.cloakroom_token;
    const apiUrl = sess.cloakroom_api_url;
    if (!token || !apiUrl) return;
    if (this.backgroundSocket && this.backgroundSocketToken === token) return;

    this.teardownBackgroundSocket();
    this.backgroundSocketToken = token;
    this.backgroundSocket = this.chatService.connectSocket(apiUrl, token);

    const refreshUnread = (eventPayload: unknown): void => {
      const data = (eventPayload as { data?: Record<string, unknown> })?.data ?? (eventPayload as Record<string, unknown>);
      const wsId = data?.['workspace_id'] ?? data?.['workspaceId'];
      if (wsId !== undefined && wsId !== null && sess.workspace_id && Number(wsId) !== Number(sess.workspace_id)) {
        return;
      }
      this.chatService
        .getWorkspaceSession()
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe((res) => {
          if (isApiSuccess(res) && res.data) {
            this.chatService.setUnreadCount(Number(res.data.total_unread_count || 0));
          }
        });
    };

    this.backgroundSocket.on('unread:update', refreshUnread);

    this.backgroundSocket.on('workspace:member_removed', (eventPayload: unknown) => {
      const data =
        (eventPayload as { data?: Record<string, unknown> })?.data ?? (eventPayload as Record<string, unknown>);
      const wsId = data?.['workspace_id'] ?? data?.['workspaceId'];
      if (wsId !== undefined && wsId !== null && sess.workspace_id && Number(wsId) !== Number(sess.workspace_id)) {
        return;
      }
      const removedEmail = String(data?.['email'] ?? '').trim().toLowerCase();
      if (!removedEmail) return;

      this.cloakroomInviteService.notifyMemberRemoved(removedEmail, Number(wsId) || undefined);
      this.cloakroomInviteService
        .syncMemberStatuses([removedEmail])
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe();
    });

    this.backgroundSocket.on('workspace:access_revoked', (eventPayload: unknown) => {
      const data =
        (eventPayload as { data?: Record<string, unknown> })?.data ?? (eventPayload as Record<string, unknown>);
      const wsId = data?.['workspace_id'] ?? data?.['workspaceId'];
      if (wsId !== undefined && wsId !== null && sess.workspace_id && Number(wsId) !== Number(sess.workspace_id)) {
        return;
      }
      this.chatService.refreshWorkspaceSession();
    });

    this.backgroundSocket.on('workspace:member_status_changed', (eventPayload: unknown) => {
      const data =
        (eventPayload as { data?: Record<string, unknown> })?.data ?? (eventPayload as Record<string, unknown>);
      const wsId = data?.['workspace_id'] ?? data?.['workspaceId'];
      if (wsId !== undefined && wsId !== null && sess.workspace_id && Number(wsId) !== Number(sess.workspace_id)) {
        return;
      }
      const changedEmail = String(data?.['email'] ?? '').trim().toLowerCase();
      if (!changedEmail) return;
      const isActive = Boolean(data?.['is_active']);
      this.cloakroomInviteService.notifyMemberStatusChanged(changedEmail, isActive, Number(wsId) || undefined);
    });
  }

  private teardownBackgroundSocket(): void {
    if (this.backgroundSocket) {
      this.backgroundSocket.removeAllListeners();
      this.backgroundSocket.disconnect();
      this.backgroundSocket = null;
    }
    this.backgroundSocketToken = null;
  }
}
