import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import { ChatService } from '../../../core/services/chat.service';
import { ToastService } from '../../../core/services/toast.service';
import { CloakroomInviteService } from '../../../core/services/cloakroom-invite.service';
import { extractApiErrorMessage, isApiSuccess } from '../../../core/utils/api-error.util';
import { confirmMemberChatAction } from '../../../shared/utils/chat-confirmation.util';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { AddEditClientVendorComponent } from '../add-edit-client-vendor/add-edit-client-vendor.component';
import { ClientCustomerVendorFormData, ClientVendorListItem } from '../client-vendor.model';
import { ClientVendorService } from '../client-vendor.service';
import { ENTITY_LINK_ORIGIN_KEY, EntityLinkOrigin, readEntityLinkOrigin } from '../../../shared/utils/entity-route.util';

@Component({
  selector: 'app-client-vendor-detail',
  standalone: false,
  templateUrl: './client-vendor-detail.component.html',
  styleUrl: './client-vendor-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientVendorDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly clientVendorService = inject(ClientVendorService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly authService = inject(AuthService);
  private readonly chatService = inject(ChatService);
  private readonly cloakroomInviteService = inject(CloakroomInviteService);

  readonly canManageVendors = this.authService.canManageVendors;
  readonly canInviteToChat = this.authService.canInviteToChat;
  readonly isStationEnabled = this.chatService.isStationEnabled;
  readonly canManagePartnerLedger = this.authService.canManagePartnerLedger;
  readonly vendor = signal<ClientCustomerVendorFormData | null>(null);
  readonly isLoading = signal(false);
  readonly isInvitingCloakroom = signal(false);
  readonly isRemovingCloakroom = signal(false);
  readonly isTogglingChatActive = signal(false);
  readonly isChatActive = signal(true);
  origin: EntityLinkOrigin | null = null;

  readonly currentVendorId = signal<number | null>(null);
  readonly vendorIds = signal<number[]>([]);

  ngOnInit(): void {
    this.origin = readEntityLinkOrigin(this.router);
    const stateIds = history.state?.vendorIds;
    if (Array.isArray(stateIds) && stateIds.length > 0) {
      this.vendorIds.set(stateIds);
    }

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const vendorId = Number(params.get('id'));
      if (!Number.isFinite(vendorId) || vendorId <= 0) {
        this.toastService.error('Vendor ID not found');
        return;
      }

      this.currentVendorId.set(vendorId);
      this.loadVendor(vendorId);
    });

    this.cloakroomInviteService.memberRemoved$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ email }) => {
        const current = this.vendor();
        if (current?.email && current.email.trim().toLowerCase() === email && current.is_cloakroom_invited) {
          this.vendor.set({ ...current, is_cloakroom_invited: false });
        }
      });

    this.cloakroomInviteService.memberStatusChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ email, isActive }) => {
        const current = this.vendor();
        if (current?.email && current.email.trim().toLowerCase() === email) {
          this.isChatActive.set(isActive);
        }
      });
  }

  async inviteToCloakroom(): Promise<void> {
    const current = this.vendor();
    const email = current?.email?.trim() || '';
    const recordId = this.commonHelper.toPositiveNumber(current?.id) ?? undefined;
    if (!email || this.isInvitingCloakroom()) return;

    const confirmed = await confirmMemberChatAction(this.modalService, {
      action: 'invite',
      entityType: 'vendor',
      displayName: current?.name || email,
    });
    if (!confirmed) return;

    this.isInvitingCloakroom.set(true);
    this.cloakroomInviteService
      .sendWorkspaceInvite({ mobile_user_id: recordId, email, entity_type: 'vendor', role: 'anonymous_member' })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isInvitingCloakroom.set(false);
          if (isApiSuccess(res)) {
            this.vendor.update((v) => (v ? { ...v, is_cloakroom_invited: true } : v));
            this.toastService.success(res.message?.trim() || 'Chat invite sent');
          } else {
            this.toastService.error(res.message?.trim() || 'Failed to send Chat invite');
          }
        },
        error: (err: unknown) => {
          this.isInvitingCloakroom.set(false);
          this.toastService.error(extractApiErrorMessage(err, 'Failed to send Chat invite'));
        },
      });
  }

  async removeFromCloakroom(): Promise<void> {
    const current = this.vendor();
    if (!current?.id || !current.email || this.isRemovingCloakroom()) return;

    const confirmed = await confirmMemberChatAction(this.modalService, {
      action: 'remove',
      entityType: 'vendor',
      displayName: current.name || current.email,
    });
    if (!confirmed) return;

    this.isRemovingCloakroom.set(true);
    this.cloakroomInviteService
      .removeWorkspaceMember({
        mobile_user_id: current.id,
        email: current.email ?? undefined,
        entity_type: 'vendor',
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isRemovingCloakroom.set(false);
          if (isApiSuccess(res)) {
            this.vendor.update((v) => (v ? { ...v, is_cloakroom_invited: false } : v));
            this.toastService.success(res.message?.trim() || 'Removed from Chat workspace');
          } else {
            this.toastService.error(res.message?.trim() || 'Failed to remove from Chat');
          }
        },
        error: (err: unknown) => {
          this.isRemovingCloakroom.set(false);
          this.toastService.error(extractApiErrorMessage(err, 'Failed to remove from Chat'));
        },
      });
  }

  async toggleChatActive(): Promise<void> {
    const current = this.vendor();
    if (!current?.id || !current.email || this.isTogglingChatActive()) return;

    const nextActive = !this.isChatActive();
    const confirmed = await confirmMemberChatAction(this.modalService, {
      action: nextActive ? 'activate' : 'deactivate',
      entityType: 'vendor',
      displayName: current.name || current.email,
    });
    if (!confirmed) return;

    this.isTogglingChatActive.set(true);
    this.cloakroomInviteService
      .toggleMemberActive({
        mobile_user_id: current.id,
        email: current.email ?? undefined,
        entity_type: 'vendor',
        is_active: nextActive,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isTogglingChatActive.set(false);
          if (isApiSuccess(res)) {
            this.isChatActive.set(nextActive);
            this.toastService.success(
              res.message?.trim() || (nextActive ? 'User chat access activated' : 'User chat access deactivated'),
            );
          } else {
            this.toastService.error(res.message?.trim() || 'Failed to update chat status');
          }
        },
        error: (err: unknown) => {
          this.isTogglingChatActive.set(false);
          this.toastService.error(extractApiErrorMessage(err, 'Failed to update chat status'));
        },
      });
  }

  canNavigatePrevious(): boolean {
    const ids = this.vendorIds();
    const currentId = this.currentVendorId();
    if (!currentId || ids.length === 0) return false;
    return ids.indexOf(currentId) > 0;
  }

  canNavigateNext(): boolean {
    const ids = this.vendorIds();
    const currentId = this.currentVendorId();
    if (!currentId || ids.length === 0) return false;
    const index = ids.indexOf(currentId);
    return index >= 0 && index < ids.length - 1;
  }

  onPreviousVendor(): void {
    const ids = this.vendorIds();
    const currentId = this.currentVendorId();
    const index = ids.indexOf(currentId ?? 0);
    if (index > 0) {
      const prevId = ids[index - 1];
      void this.router.navigate(['/client-vendor', 'vendors', 'details', prevId], {
        state: { vendorIds: ids, origin: this.origin },
      });
    }
  }

  onNextVendor(): void {
    const ids = this.vendorIds();
    const currentId = this.currentVendorId();
    const index = ids.indexOf(currentId ?? 0);
    if (index >= 0 && index < ids.length - 1) {
      const nextId = ids[index + 1];
      void this.router.navigate(['/client-vendor', 'vendors', 'details', nextId], {
        state: { vendorIds: ids, origin: this.origin },
      });
    }
  }

  backToVendors(): void {
    if (this.origin) {
      void this.router.navigate(this.origin.commands);
      return;
    }
    void this.router.navigate(['/client-vendor', 'vendors']);
  }

  backToOriginRecord(): void {
    const origin = this.origin;
    if (!origin?.recordCommands) return;
    void this.router.navigate(origin.recordCommands, { state: origin.recordState });
  }

  openPartnerLedger(): void {
    if (!this.canManagePartnerLedger()) return;
    const partnerId = this.currentVendorId();
    if (!partnerId || partnerId <= 0) return;

    void this.router.navigate(['/reporting', 'partner-ledger'], {
      queryParams: { partner_id: partnerId },
      state: {
        [ENTITY_LINK_ORIGIN_KEY]: {
          label: 'Vendors',
          commands: ['/client-vendor', 'vendors', 'details', partnerId],
          iconSrc: 'assets/Vendor/vendors.png',
        } satisfies EntityLinkOrigin,
      },
    });
  }

  openEditVendor(): void {
    if (!this.canManageVendors()) return;

    const currentVendor = this.vendor();
    if (!currentVendor) return;

    const modalRef = this.modalService.open(AddEditClientVendorComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.vendor = {
      ...currentVendor,
      email: currentVendor.email ?? '',
    } as ClientVendorListItem;

    modalRef.result
      .then((saved) => {
        if (saved) this.loadVendor(currentVendor.id);
      })
      .catch(() => { });
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount, { fallback: '0.00', style: 'simple' }).replace(/^₹/, '');
  }

  formatAccount(code?: string | null, name?: string | null): string {
    if (code && name) return `${code} - ${name}`;
    return name || '-';
  }

  private loadVendor(vendorId: number): void {
    this.isLoading.set(true);
    this.clientVendorService.getClientVendorForm(vendorId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.status === false || !response.data) {
          this.toastService.error(response.message?.trim() || 'Failed to load vendor details');
          return;
        }

        this.vendor.set(response.data);

        if (response.data.is_cloakroom_invited && response.data.email && this.isStationEnabled()) {
          this.cloakroomInviteService
            .syncMemberStatuses([response.data.email])
            .pipe(take(1), takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (syncRes) => {
                const emailKey = response.data?.email?.trim().toLowerCase() ?? '';
                const st = emailKey ? syncRes?.data?.statuses?.[emailKey] : undefined;
                if (st && !st.is_invited_or_connected) {
                  this.vendor.update((v) => (v ? { ...v, is_cloakroom_invited: false } : v));
                } else if (st) {
                  this.isChatActive.set(st.is_chat_active !== false && !st.is_deactivated);
                }
              },
              error: () => { },
            });
        }
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.toastService.error(extractApiErrorMessage(error, 'Failed to load vendor details'));
      },
    });
  }
}
