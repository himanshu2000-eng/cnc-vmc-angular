import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { CustomerService } from '../../customer.service';
import { ToastService } from '../../../../core/services/toast.service';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { AccountPaymentFormData, AccountPaymentListItem, AvailableInvoiceForPayment } from '../../customer.model';
import { ApplyInvoicePaymentComponent } from '../apply-invoice-payment/apply-invoice-payment.component';
import { take } from 'rxjs';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import { ENTITY_LINK_ORIGIN_KEY, EntityLinkOrigin, readEntityLinkOrigin } from '../../../../shared/utils/entity-route.util';
import { extractBlobErrorMessage, printPdfBlobInIframe } from '../../../../shared/utils/pdf-print.util';
import { AdminEmailComposeModalComponent } from '../../../../shared/components/admin-email-compose-modal/admin-email-compose-modal.component';

@Component({
  selector: 'app-payment-detail',
  standalone: false,
  templateUrl: './payment-detail.component.html',
  styleUrl: './payment-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentDetailComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly customerService = inject(CustomerService);
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  readonly payment = signal<AccountPaymentFormData | null>(null);
  invoiceId: string | null = null;
  invoiceNumber: string | null = null;
  subscriptionId: string | null = null;
  subscriptionNumber: string | null = null;
  readonly isLoading = signal(false);
  readonly availableInvoices = signal<AvailableInvoiceForPayment[]>([]);
  readonly isAvailableInvoicesLoading = signal(false);
  readonly availableInvoicesLoadFailed = signal(false);
  readonly isConfirming = signal(false);
  readonly isCancelling = signal(false);
  readonly isResettingToDraft = signal(false);
  readonly isPrintingPdf = signal(false);
  readonly currentRecordId = signal<number | null>(null);
  readonly recordIds = signal<number[]>([]);
  origin: EntityLinkOrigin | null = null;
  private availableInvoicesRequestId = 0;
  private formRequestId = 0;

  readonly linkOrigin = computed<EntityLinkOrigin>(() => {
    const item = this.payment();
    return {
      label: 'Payments',
      commands: ['/customers', 'payments'],
      iconSrc: 'assets/configuration/payment-type (2).png',
      recordLabel: item?.name ?? null,
      recordCommands: item?.id ? ['/customers', 'payments', 'details', item.id] : ['/customers', 'payments'],
    };
  });

  ngOnInit(): void {
    this.recordIds.set(this.readRecordIds(history.state?.recordIds));
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.origin = readEntityLinkOrigin(this.router);
      const paymentId = Number(params.get('id'));
      if (!Number.isFinite(paymentId) || paymentId <= 0) return;

      this.currentRecordId.set(paymentId);
      this.loadPaymentData(paymentId);
    });
  }

  canNavigatePrevious(): boolean {
    return !this.isActionLoading() && this.getCurrentRecordIndex() > 0;
  }

  canNavigateNext(): boolean {
    const index = this.getCurrentRecordIndex();
    return !this.isActionLoading() && index >= 0 && index < this.recordIds().length - 1;
  }

  onPreviousRecord(): void {
    const index = this.getCurrentRecordIndex();
    if (index > 0) this.openRecord(this.recordIds()[index - 1]);
  }

  onNextRecord(): void {
    const ids = this.recordIds();
    const index = this.getCurrentRecordIndex();
    if (index >= 0 && index < ids.length - 1) this.openRecord(ids[index + 1]);
  }

  private openRecord(paymentId: number): void {
    if (this.isActionLoading()) return;

    void this.router.navigate(['/customers', 'payments', 'details', paymentId], {
      state: {
        recordIds: this.recordIds(),
        [ENTITY_LINK_ORIGIN_KEY]: this.origin ?? undefined,
        invoiceId: this.invoiceId,
        invoiceNumber: this.invoiceNumber,
        subscriptionId: this.subscriptionId,
        subscriptionNumber: this.subscriptionNumber,
        origin: this.origin,
      },
    });
  }

  openJournalEntry(moveId: number | null | undefined): void {
    if (!moveId) return;
    const payment = this.payment();
    const paymentOrigin = this.linkOrigin();
    void this.router.navigate(['/accounting', 'journal-entries', 'details', moveId], {
      state: {
        paymentId: payment?.id ?? null,
        paymentName: payment?.name ?? null,
        recordIds: this.recordIds(),
        invoiceId: this.invoiceId,
        invoiceNumber: this.invoiceNumber,
        subscriptionId: this.subscriptionId,
        subscriptionNumber: this.subscriptionNumber,
        origin: this.origin,
        [ENTITY_LINK_ORIGIN_KEY]: {
          ...paymentOrigin,
          recordLabel: paymentOrigin.recordLabel || (payment ? 'Payment #' + payment.id : null),
          recordState: {
            ...paymentOrigin.recordState,
            ...history.state,
            recordIds: this.recordIds(),
          },
        },
      },
    });
  }

  private getCurrentRecordIndex(): number {
    const currentId = this.currentRecordId();
    return currentId ? this.recordIds().indexOf(currentId) : -1;
  }

  private readRecordIds(value: unknown): number[] {
    if (!Array.isArray(value)) return [];
    return value.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0);
  }

  private loadPaymentData(paymentId: number): void {
    const state = history.state ?? {};
    if ('invoiceId' in state) this.invoiceId = state.invoiceId ?? null;
    if ('invoiceNumber' in state) this.invoiceNumber = state.invoiceNumber ?? null;
    if ('subscriptionId' in state) this.subscriptionId = state.subscriptionId ?? null;
    if ('subscriptionNumber' in state) this.subscriptionNumber = state.subscriptionNumber ?? null;

    const currentPayment = this.payment();
    if (currentPayment && Number(currentPayment.id) !== paymentId) this.payment.set(null);

    const navigationPayment = this.router.getCurrentNavigation()?.extras.state?.['payment'];
    const savedPayment = history.state?.payment;
    const listPayment = this.isPaymentListItem(navigationPayment, paymentId)
      ? navigationPayment : this.isPaymentListItem(savedPayment, paymentId)
        ? savedPayment : null;

    if (listPayment) this.payment.set(this.fromListItem(listPayment));

    const fallback = this.payment();
    this.loadPaymentForm(paymentId, fallback && Number(fallback.id) === paymentId ? fallback : null);
  }

  backToPayments(): void {
    if (this.origin) {
      void this.router.navigate(this.origin.commands);
      return;
    }
    void this.router.navigate(['/customers', 'payments']);
  }

  backToOriginRecord(): void {
    const origin = this.origin;
    if (!origin?.recordCommands) return;
    void this.router.navigate(origin.recordCommands, { state: origin.recordState });
  }

  backToInvoices(): void {
    void this.router.navigate(['/customers', 'invoices']);
  }

  backToInvoice(): void {
    void this.router.navigate(['/customers/invoices/details', this.invoiceId], {
      state: {
        subscriptionId: this.subscriptionId,
        subscriptionNumber: this.subscriptionNumber,
      },
    });
  }

  backToSubscriptions(): void {
    void this.router.navigate(['/subscriptions']);
  }

  backToSubscription(): void {
    void this.router.navigate(['/subscriptions/details', this.subscriptionId]);
  }

  openApplyInvoiceModal(invoice: AvailableInvoiceForPayment): void {
    const payment = this.payment();
    const paymentId = Number(payment?.id);
    const moveId = Number(invoice.move_id);
    const maximumAllocation = Math.min(
      this.commonHelper.toNumber(invoice.default_allocation_amount),
      this.commonHelper.toNumber(invoice.outstanding_amount),
      this.getRemainingAmount(),
    );

    if (!payment || !Number.isFinite(paymentId) || paymentId <= 0 || !Number.isFinite(moveId) || moveId <= 0 || maximumAllocation <= 0) {
      this.toastService.error('Payment or invoice allocation details are unavailable');
      return;
    }

    const modalRef = this.modalService.open(ApplyInvoicePaymentComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: false,
    });
    modalRef.componentInstance.paymentId = paymentId;
    modalRef.componentInstance.invoice = invoice;
    modalRef.componentInstance.allocationLimit = maximumAllocation;
    modalRef.closed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.loadPaymentForm(paymentId, payment);
    });
  }

  retryLoadAvailableInvoices(): void {
    this.loadAvailableInvoices();
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount);
  }

  getStateLabel(state: string | null | undefined): string {
    return this.commonHelper.getStateLabel(state);
  }

  getStatusTone(state: string | null | undefined): string {
    return this.commonHelper.getStatusTone(state);
  }

  getPaymentTotal(): number {
    const payment = this.payment();
    return this.commonHelper.toNumber(payment?.payment_amount ?? payment?.amount);
  }

  getAllocatedAmount(): number {
    return this.commonHelper.toNumber(this.payment()?.allocated_amount);
  }

  getRemainingAmount(): number {
    const remainingAmount = this.payment()?.remaining_amount;
    if (remainingAmount !== null && remainingAmount !== undefined) return this.commonHelper.toNumber(remainingAmount);

    return Math.max(0, this.getPaymentTotal() - this.getAllocatedAmount());
  }

  isDraft(state: string | null | undefined): boolean {
    return (state || '').trim().toLowerCase() === 'draft';
  }

  isPosted(state: string | null | undefined): boolean {
    const normalized = (state || '').trim().toLowerCase();
    return normalized === 'posted' || normalized === 'confirmed';
  }

  isCancelled(state: string | null | undefined): boolean {
    const normalized = (state || '').trim().toLowerCase();
    return normalized === 'cancel' || normalized === 'cancelled';
  }

  isActionLoading(): boolean {
    return this.isConfirming() || this.isCancelling() || this.isResettingToDraft();
  }

  confirmPayment(): void {
    const payment = this.payment();
    const paymentId = Number(payment?.id);
    if (!payment || !Number.isFinite(paymentId) || paymentId <= 0 || !this.isDraft(payment.state) || this.isActionLoading()) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Confirm Payment';
    modalRef.componentInstance.message = 'Are you sure you want to confirm this payment?';
    modalRef.componentInstance.confirmLabel = 'Confirm';
    modalRef.componentInstance.cancelLabel = 'Cancel';
    modalRef.componentInstance.variant = 'primary';
    modalRef.componentInstance.iconName = 'check';

    modalRef.result.then((confirmed) => {
      if (confirmed) {
        this.executeConfirmPayment(paymentId);
      }
    }).catch(() => {});
  }

  cancelPayment(): void {
    const payment = this.payment();
    const paymentId = Number(payment?.id);
    if (!payment || !Number.isFinite(paymentId) || paymentId <= 0 || this.isCancelled(payment.state) || this.isActionLoading()) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Cancel Payment';
    modalRef.componentInstance.message = 'Are you sure you want to cancel this payment?';
    modalRef.componentInstance.confirmLabel = 'Cancel Payment';
    modalRef.componentInstance.cancelLabel = 'Close';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.componentInstance.iconName = 'alert-triangle';

    modalRef.result.then((confirmed) => {
      if (confirmed) {
        this.executeCancelPayment(paymentId);
      }
    }).catch(() => {});
  }

  resetToDraft(): void {
    const payment = this.payment();
    const paymentId = Number(payment?.id);
    if (!payment || !Number.isFinite(paymentId) || paymentId <= 0 || this.isDraft(payment.state) || this.isActionLoading()) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Reset to Draft';
    modalRef.componentInstance.message = 'Are you sure you want to reset this payment to draft?';
    modalRef.componentInstance.confirmLabel = 'Reset to Draft';
    modalRef.componentInstance.cancelLabel = 'Cancel';
    modalRef.componentInstance.variant = 'warning';
    modalRef.componentInstance.iconName = 'alert-triangle';

    modalRef.result.then((confirmed) => {
      if (confirmed) {
        this.executeResetToDraft(paymentId);
      }
    }).catch(() => {});
  }

  private executeConfirmPayment(paymentId: number): void {
    this.isConfirming.set(true);
    this.customerService
      .confirmAccountPayment({ id: paymentId })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isConfirming.set(false);
          this.toastService.success(response?.message || 'Payment confirmed successfully');
          this.loadPaymentForm(paymentId, this.payment());
        },
        error: (error) => {
          this.isConfirming.set(false);
          this.toastService.error(error?.error?.message || 'Failed to confirm payment');
        },
      });
  }

  private executeCancelPayment(paymentId: number): void {
    this.isCancelling.set(true);
    this.customerService
      .cancelAccountPayment({ id: paymentId })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isCancelling.set(false);
          this.toastService.success(response?.message || 'Payment cancelled successfully');
          this.loadPaymentForm(paymentId, this.payment());
        },
        error: (error) => {
          this.isCancelling.set(false);
          this.toastService.error(error?.error?.message || 'Failed to cancel payment');
        },
      });
  }

  private executeResetToDraft(paymentId: number): void {
    this.isResettingToDraft.set(true);
    this.customerService
      .resetAccountPaymentToDraft({ id: paymentId })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isResettingToDraft.set(false);
          this.toastService.success(response?.message || 'Payment reset to draft successfully');
          this.loadPaymentForm(paymentId, this.payment());
        },
        error: (error) => {
          this.isResettingToDraft.set(false);
          this.toastService.error(error?.error?.message || 'Failed to reset payment to draft');
        },
      });
  }

  private loadPaymentForm(paymentId: number, fallback: AccountPaymentFormData | null): void {
    const requestId = ++this.formRequestId;
    this.isLoading.set(true);
    this.customerService.getAccountPaymentForm(paymentId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (requestId !== this.formRequestId) return;
        this.isLoading.set(false);
        const formData = this.unwrapPaymentFormData(response.data);
        if (response.status === false || !formData) {
          this.handlePaymentLoadFailure(response.message?.trim() || 'Failed to load payment details');
          return;
        }

        const payment = {
          ...formData,
          name: formData.name ?? fallback?.name ?? null,
          move_id: formData.move_id ?? fallback?.move_id ?? null,
          mobile_user_id: formData.mobile_user_id ?? fallback?.mobile_user_id ?? null,
          mobile_user_name: formData.mobile_user_name ?? fallback?.mobile_user_name ?? null,
          payment_type_id: formData.payment_type_id ?? (formData as any)['payment-type-id'] ?? fallback?.payment_type_id ?? null,
          payment_type_name:
            formData.payment_type_name ??
            (formData as any)['payment-type-name'] ??
            (formData as any).payment_type_id_name ??
            fallback?.payment_type_name ??
            null,
          payment_date: formData.payment_date ?? fallback?.payment_date ?? null,
          amount: formData.amount ?? fallback?.amount ?? null,
          payment_amount: formData.payment_amount ?? fallback?.payment_amount ?? null,
          remaining_amount: formData.remaining_amount ?? fallback?.remaining_amount ?? null,
          allocated_amount: formData.allocated_amount ?? fallback?.allocated_amount ?? null,
          state: formData.state ?? fallback?.state ?? null,
          invoices: formData.invoices ?? fallback?.invoices ?? [],
        };
        this.payment.set(payment);
        this.loadAvailableInvoices(payment);
      },
      error: (error: Error) => {
        if (requestId !== this.formRequestId) return;
        this.isLoading.set(false);
        this.handlePaymentLoadFailure(error.message?.trim() || 'Failed to load payment details');
      },
    });
  }

  private handlePaymentLoadFailure(message: string): void {
    const payment = this.payment();
    if (!payment) {
      this.toastService.error(message);
      return;
    }

    this.loadAvailableInvoices(payment);
  }

  private failAvailableInvoices(message: string): void {
    this.availableInvoices.set([]);
    this.availableInvoicesLoadFailed.set(true);
    this.toastService.error(message);
  }

  private fromListItem(payment: AccountPaymentListItem): AccountPaymentFormData {
    return {
      id: payment.id,
      move_id: payment.move_id ?? null,
      name: payment.name,
      mobile_user_id: payment.mobile_user_id ?? null,
      mobile_user_name: payment.mobile_user_name ?? null,
      payment_type_id: payment.payment_type_id ?? null,
      payment_type_name: payment.payment_type_name ?? null,
      payment_date: payment.payment_date,
      amount: payment.amount,
      payment_amount: payment.amount,
      remaining_amount: null,
      allocated_amount: null,
      state: payment.state,
      is_out: payment.is_out ?? false,
      invoices: payment.invoices ?? [],
    };
  }

  private isPaymentListItem(value: unknown, paymentId: number): value is AccountPaymentListItem {
    return Boolean(value) && typeof value === 'object' && Number((value as AccountPaymentListItem).id) === paymentId;
  }

  private loadAvailableInvoices(payment: AccountPaymentFormData | null = this.payment()): void {
    const paymentId = Number(payment?.id);
    const mobileUserId = Number(payment?.mobile_user_id);
    const requestId = ++this.availableInvoicesRequestId;

    if (!Number.isFinite(paymentId) || paymentId <= 0 || !Number.isFinite(mobileUserId) || mobileUserId <= 0) {
      this.availableInvoices.set([]);
      this.isAvailableInvoicesLoading.set(false);
      this.availableInvoicesLoadFailed.set(false);
      return;
    }

    this.isAvailableInvoicesLoading.set(true);
    this.availableInvoicesLoadFailed.set(false);
    this.customerService.getAvailableInvoicesForPayment({ payment_id: paymentId, mobile_user_id: mobileUserId }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (requestId !== this.availableInvoicesRequestId) return;

        this.isAvailableInvoicesLoading.set(false);
        if (response.status === false) {
          this.failAvailableInvoices(response.message?.trim() || 'Failed to load available invoices');
          return;
        }

        this.availableInvoices.set(this.normalizeAvailableInvoices(response.data));
      },
      error: (error: Error) => {
        if (requestId !== this.availableInvoicesRequestId) return;

        this.isAvailableInvoicesLoading.set(false);
        this.failAvailableInvoices(error.message?.trim() || 'Failed to load available invoices');
      },
    });
  }

  private unwrapPaymentFormData(data: unknown): AccountPaymentFormData | null {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;

    const responseData = data as Record<string, unknown>;
    const nestedData = responseData['data'];
    const paymentData = nestedData && typeof nestedData === 'object' && !Array.isArray(nestedData)
      ? nestedData
      : responseData;

    return paymentData as AccountPaymentFormData;
  }

  private normalizeAvailableInvoices(data: unknown): AvailableInvoiceForPayment[] {
    const rows = Array.isArray(data) ? data
      : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>)['data'])
        ? (data as Record<string, unknown>)['data'] as unknown[] : [];

    return rows.map((value): AvailableInvoiceForPayment | null => {
      if (!value || typeof value !== 'object') return null;

      const invoice = value as Record<string, unknown>;
      const moveId = this.commonHelper.toNumber(invoice['move_id'] as number | string | null | undefined);
      if (moveId <= 0) return null;

      return {
        move_id: moveId,
        move_name: typeof invoice['move_name'] === 'string' ? invoice['move_name'] : null,
        move_date: typeof invoice['move_date'] === 'string' ? invoice['move_date'] : null,
        invoice_total: this.commonHelper.toNumber(
          invoice['invoice_total'] ?? invoice['invoice_amount'] ?? invoice['amount_total'],
        ),
        already_paid: this.commonHelper.toNumber(invoice['already_paid']),
        outstanding_amount: this.commonHelper.toNumber(
          invoice['outstanding_amount'] ?? invoice['amount_residual'] ?? invoice['residual_amount'],
        ),
        default_allocation_amount: this.commonHelper.toNumber(
          invoice['default_allocation_amount'] ?? invoice['outstanding_amount'] ?? invoice['amount_residual'],
        ),
      };
    }).filter((invoice): invoice is AvailableInvoiceForPayment => invoice !== null);
  }

  printPaymentPdf(): void {
    const paymentId = Number(this.payment()?.id);
    if (!Number.isFinite(paymentId) || paymentId <= 0) {
      this.toastService.error('Payment details not loaded yet');
      return;
    }

    if (this.isPrintingPdf()) return;
    this.isPrintingPdf.set(true);

    this.customerService
      .printAdminPaymentPdf(paymentId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.isPrintingPdf.set(false);
          printPdfBlobInIframe(blob, 'payment-print-frame');
        },
        error: async (err: unknown) => {
          this.isPrintingPdf.set(false);
          this.toastService.error(await extractBlobErrorMessage(err, 'Failed to generate payment PDF'));
        },
      });
  }

  openSendEmailModal(): void {
    const payment = this.payment();
    const paymentId = Number(payment?.id);
    if (!Number.isFinite(paymentId) || paymentId <= 0) {
      this.toastService.error('Payment details not loaded yet');
      return;
    }

    const modalRef = this.modalService.open(AdminEmailComposeModalComponent, {
      windowClass: 'email-compose-modal-window',
      size: 'xl',
      centered: true,
      backdrop: 'static',
    });

    modalRef.componentInstance.paymentId = paymentId;
    modalRef.componentInstance.templateType = 'payment';
    modalRef.componentInstance.documentNumber = payment?.name || `PMT-#${paymentId}`;
    modalRef.componentInstance.invoiceData = payment;
    modalRef.componentInstance.partnerId = payment?.mobile_user_id
      ? Number(payment.mobile_user_id)
      : undefined;
  }
}
