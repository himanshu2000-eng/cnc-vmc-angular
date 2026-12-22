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
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { confirmMemberChatAction } from '../../../shared/utils/chat-confirmation.util';
import { AddEditClientCustomerComponent } from '../add-edit-client-customer/add-edit-client-customer.component';
import { ClientCustomerFormData, ClientCustomerListItem } from '../client-customer.model';
import { ClientCustomerService } from '../client-customer.service';
import { ENTITY_LINK_ORIGIN_KEY, EntityLinkOrigin, readEntityLinkOrigin } from '../../../shared/utils/entity-route.util';

@Component({
  selector: 'app-client-customer-detail',
  standalone: false,
  templateUrl: './client-customer-detail.component.html',
  styleUrl: './client-customer-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientCustomerDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly clientCustomerService = inject(ClientCustomerService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly authService = inject(AuthService);
  private readonly chatService = inject(ChatService);
  private readonly cloakroomInviteService = inject(CloakroomInviteService);

  readonly canManageCustomers = this.authService.canManageCustomers;
  readonly canInviteToChat = this.authService.canInviteToChat;
  readonly isStationEnabled = this.chatService.isStationEnabled;
  readonly canManagePartnerLedger = this.authService.canManagePartnerLedger;
  readonly customer = signal<ClientCustomerFormData | null>(null);
  readonly isLoading = signal(false);
  readonly isInvitingCloakroom = signal(false);
  readonly isRemovingCloakroom = signal(false);
  readonly isTogglingChatActive = signal(false);
  readonly isChatActive = signal(true);
  origin: EntityLinkOrigin | null = null;

  readonly currentCustomerId = signal<number | null>(null);
  readonly customerIds = signal<number[]>([]);

  ngOnInit(): void {
    this.origin = readEntityLinkOrigin(this.router);
    const stateIds = history.state?.customerIds;
    if (Array.isArray(stateIds) && stateIds.length > 0) {
      this.customerIds.set(stateIds);
    }

    this.cloakroomInviteService.memberRemoved$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ email }) => {
        const currentEmail = (this.customer()?.email || '').trim().toLowerCase();
        if (currentEmail && currentEmail === email) {
          this.customer.update((c) => (c ? { ...c, is_cloakroom_invited: false } : c));
        }
      });

    this.cloakroomInviteService.memberStatusChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ email, isActive }) => {
        const currentEmail = (this.customer()?.email || '').trim().toLowerCase();
        if (currentEmail && currentEmail === email) {
          this.isChatActive.set(isActive);
        }
      });

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const customerId = Number(params.get('id'));
      if (!Number.isFinite(customerId) || customerId <= 0) {
        this.toastService.error('Customer ID not found');
        return;
      }

      this.currentCustomerId.set(customerId);
      this.loadCustomer(customerId);
    });
  }

  async inviteToCloakroom(): Promise<void> {
    const current = this.customer();
    const email = current?.email?.trim() || '';
    const recordId = this.commonHelper.toPositiveNumber(current?.id) ?? undefined;
    if (!email || this.isInvitingCloakroom()) return;

    const confirmed = await confirmMemberChatAction(this.modalService, {
      action: 'invite',
      entityType: 'customer',
      displayName: current?.name || email,
    });
    if (!confirmed) return;

    this.isInvitingCloakroom.set(true);
    this.cloakroomInviteService
      .sendWorkspaceInvite({ mobile_user_id: recordId, email, entity_type: 'customer', role: 'anonymous_member' })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isInvitingCloakroom.set(false);
          if (isApiSuccess(res)) {
            this.customer.update((c) => (c ? { ...c, is_cloakroom_invited: true } : c));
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
    const current = this.customer();
    const email = current?.email?.trim() || '';
    const recordId = this.commonHelper.toPositiveNumber(current?.id) ?? undefined;
    if (!email || this.isRemovingCloakroom()) return;

    const confirmed = await confirmMemberChatAction(this.modalService, {
      action: 'remove',
      entityType: 'customer',
      displayName: current?.name || email,
    });
    if (!confirmed) return;

    this.isRemovingCloakroom.set(true);
    this.cloakroomInviteService
      .removeWorkspaceMember({ mobile_user_id: recordId, email, entity_type: 'customer' })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isRemovingCloakroom.set(false);
          if (isApiSuccess(res)) {
            this.customer.update((c) => (c ? { ...c, is_cloakroom_invited: false } : c));
            this.toastService.success(res.message?.trim() || 'Removed from Cloakroom chat');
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
    const current = this.customer();
    if (!current?.id || !current.email || this.isTogglingChatActive()) return;

    const nextActive = !this.isChatActive();
    const confirmed = await confirmMemberChatAction(this.modalService, {
      action: nextActive ? 'activate' : 'deactivate',
      entityType: 'customer',
      displayName: current.name || current.email,
    });
    if (!confirmed) return;

    this.isTogglingChatActive.set(true);
    this.cloakroomInviteService
      .toggleMemberActive({
        mobile_user_id: current.id,
        email: current.email ?? undefined,
        entity_type: 'customer',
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
    const ids = this.customerIds();
    const currentId = this.currentCustomerId();
    if (!currentId || ids.length === 0) return false;
    return ids.indexOf(currentId) > 0;
  }

  canNavigateNext(): boolean {
    const ids = this.customerIds();
    const currentId = this.currentCustomerId();
    if (!currentId || ids.length === 0) return false;
    const index = ids.indexOf(currentId);
    return index >= 0 && index < ids.length - 1;
  }

  onPreviousCustomer(): void {
    const ids = this.customerIds();
    const currentId = this.currentCustomerId();
    const index = ids.indexOf(currentId ?? 0);
    if (index > 0) {
      const prevId = ids[index - 1];
      void this.router.navigate(['/client-customers', 'customers', 'details', prevId], {
        state: { customerIds: ids, origin: this.origin },
      });
    }
  }

  onNextCustomer(): void {
    const ids = this.customerIds();
    const currentId = this.currentCustomerId();
    const index = ids.indexOf(currentId ?? 0);
    if (index >= 0 && index < ids.length - 1) {
      const nextId = ids[index + 1];
      void this.router.navigate(['/client-customers', 'customers', 'details', nextId], {
        state: { customerIds: ids, origin: this.origin },
      });
    }
  }

  backToCustomers(): void {
    if (this.origin) {
      void this.router.navigate(this.origin.commands);
      return;
    }
    void this.router.navigate(['/client-customers', 'customers']);
  }

  backToOriginRecord(): void {
    const origin = this.origin;
    if (!origin?.recordCommands) return;
    void this.router.navigate(origin.recordCommands, { state: origin.recordState });
  }

  openPartnerLedger(): void {
    if (!this.canManagePartnerLedger()) return;
    const partnerId = this.currentCustomerId();
    if (!partnerId || partnerId <= 0) return;

    void this.router.navigate(['/reporting', 'partner-ledger'], {
      queryParams: { partner_id: partnerId },
      state: {
        [ENTITY_LINK_ORIGIN_KEY]: {
          label: 'Customers',
          commands: ['/client-customers', 'customers', 'details', partnerId],
          iconSrc: 'assets/customers/customers.png',
        } satisfies EntityLinkOrigin,
      },
    });
  }

  openEditCustomer(): void {
    if (!this.canManageCustomers()) return;

    const currentCustomer = this.customer();
    if (!currentCustomer) return;

    const modalRef = this.modalService.open(AddEditClientCustomerComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.customer = currentCustomer as ClientCustomerListItem;

    modalRef.result
      .then((saved) => {
        if (saved) this.loadCustomer(currentCustomer.id);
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

  private loadCustomer(customerId: number): void {
    this.isLoading.set(true);
    this.clientCustomerService.getClientCustomerForm(customerId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.status === false || !response.data) {
          this.toastService.error(response.message?.trim() || 'Failed to load customer details');
          return;
        }

        const customerData = {
          ...response.data,
          is_default_customer: this.toActiveFlag(response.data.is_default_customer),
        };
        this.customer.set(customerData);

        if (customerData.is_cloakroom_invited && customerData.email && this.isStationEnabled()) {
          this.cloakroomInviteService
            .syncMemberStatuses([customerData.email])
            .pipe(take(1), takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (syncRes) => {
                const emailKey = customerData.email?.trim().toLowerCase() ?? '';
                const st = emailKey ? syncRes?.data?.statuses?.[emailKey] : undefined;
                if (st && !st.is_invited_or_connected) {
                  this.customer.update((cur) => (cur ? { ...cur, is_cloakroom_invited: false } : cur));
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
        this.toastService.error(extractApiErrorMessage(error, 'Failed to load customer details'));
      },
    });
  }

  private toActiveFlag(rawValue: unknown): boolean {
    return rawValue === true || rawValue === 1 || rawValue === '1' || rawValue === 'true';
  }
}
