import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import { AuthService } from '../../../../core/services/auth.service';
import { ChatService } from '../../../../core/services/chat.service';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import { LogoDocument } from '../../../../shared/components/logo-upload/logo-upload.model';
import { MultipleImageItem } from '../../../../shared/components/multiple-image-upload/multiple-image-upload.model';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { PaymentImageItem, PaymentImagesService } from '../../../../shared/services/payment-images.service';
import { extractApiErrorMessage } from '../../../../core/utils/api-error.util';
import {
  AvailableClientInvoiceForPayment,
  ClientAccountPaymentFormData,
  ClientCustomerPaymentListItem,
} from '../../client-customer.model';
import { ClientCustomerService } from '../../client-customer.service';
import { ApplyClientCustomerPaymentToInvoiceComponent } from '../apply-client-customer-payment-to-invoice/apply-client-customer-payment-to-invoice.component';
import { ENTITY_LINK_ORIGIN_KEY, EntityLinkOrigin, readEntityLinkOrigin } from '../../../../shared/utils/entity-route.util';
import { extractBlobErrorMessage, printPdfBlobInIframe } from '../../../../shared/utils/pdf-print.util';
import { EmailComposeModalComponent } from '../../../../shared/components/email-compose-modal/email-compose-modal.component';
import { AvailablePaymentJournalEntry } from '../../../client-accounting/pages/journal-entries/journal-entries.model';
import { PaymentJournalEntriesService } from '../../../client-accounting/pages/journal-entries/payment-journal-entries.service';

@Component({
  selector: 'app-client-customer-payment-detail',
  standalone: false,
  templateUrl: './client-customer-payment-detail.component.html',
  styleUrl: './client-customer-payment-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [PaymentJournalEntriesService],
})
export class ClientCustomerPaymentDetailComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly clientCustomerService = inject(ClientCustomerService);
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly authService = inject(AuthService);
  private readonly chatService = inject(ChatService);
  private readonly paymentImagesService = inject(PaymentImagesService);
  readonly journalEntries = inject(PaymentJournalEntriesService);

  readonly canManagePayments = this.authService.canManagePayments;
  readonly canManageDebitInvoices = this.authService.canManageDebitInvoices;
  readonly canManageBrowserSales = this.authService.canManageBrowserSales;
  readonly isStationChatActive = this.chatService.isStationChatActive;

  readonly payment = signal<ClientAccountPaymentFormData | null>(null);
  invoiceId: string | null = null;
  invoiceNumber: string | null = null;
  browserId: string | null = null;
  browserTitle: string | null = null;
  operationId: string | number | null = null;
  shiftId: string | number | null = null;
  shiftName: string | null = null;
  shiftTab: string | null = null;
  splitInvoiceId: string | number | null = null;
  splitMoveName: string | null = null;
  readonly isLoading = signal(false);
  readonly isConfirming = signal(false);
  readonly isCancelling = signal(false);
  readonly isResettingToDraft = signal(false);
  readonly isPrintingPdf = signal(false);

  origin: EntityLinkOrigin | null = null;

  /** Breadcrumb context for links opened from this Payment. */
  readonly linkOrigin = computed<EntityLinkOrigin>(() => {
    const payment = this.payment();
    return {
      label: 'Customer payments',
      commands: ['/client-customers/payments'],
      iconSrc: 'assets/configuration/payment-type (2).png',
      recordLabel: payment ? payment.name || 'Payment #' + payment.id : null,
      recordCommands: ['/client-customers/payments/details', payment?.id ?? ''],
      recordState: {
        invoiceId: this.invoiceId,
        invoiceNumber: this.invoiceNumber,
        browserId: this.browserId,
        browserTitle: this.browserTitle,
        operationId: this.operationId,
        shiftId: this.shiftId,
        shiftName: this.shiftName,
        shiftTab: this.shiftTab,
        splitInvoiceId: this.splitInvoiceId,
        splitMoveName: this.splitMoveName,
      },
    };
  });
  readonly availableInvoices = signal<AvailableClientInvoiceForPayment[]>([]);
  readonly isAvailableInvoicesLoading = signal(false);
  readonly availableInvoicesLoadFailed = signal(false);
  readonly detailTab = signal<'credits' | 'images'>('credits');
  readonly paymentImages = signal<MultipleImageItem[]>([]);
  readonly isUploadingImages = signal(false);
  readonly deletingImageId = signal<number | null>(null);
  readonly currentRecordId = signal<number | null>(null);
  readonly recordIds = signal<number[]>([]);
  private availableInvoicesRequestId = 0;
  private formRequestId = 0;

  ngOnInit(): void {
    this.recordIds.set(this.readRecordIds(history.state?.recordIds));
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const origin = readEntityLinkOrigin(this.router);
      const originListPath = origin?.commands?.slice(0, 2).join('/');
      this.origin =
        origin?.recordCommands?.slice(0, 3).join('/') ===
          '/client-accounting/journal-entries/details' ||
        originListPath === '/reporting/partner-ledger'
          ? origin
          : null;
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

    void this.router.navigate(['/client-customers', 'payments', 'details', paymentId], {
      state: {
        recordIds: this.recordIds(),
        [ENTITY_LINK_ORIGIN_KEY]: this.origin ?? undefined,
        ...this.contextState(),
      },
    });
  }

  openJournalEntry(moveId: number | null | undefined): void {
    if (!moveId) return;
    const payment = this.payment();
    const paymentOrigin = this.linkOrigin();
    void this.router.navigate(['/client-accounting', 'journal-entries', 'details', moveId], {
      state: {
        paymentId: payment?.id ?? null,
        paymentName: payment?.name ?? null,
        recordIds: this.recordIds(),
        ...this.contextState(),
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

  private contextState(): Record<string, unknown> {
    return {
      invoiceId: this.invoiceId,
      invoiceNumber: this.invoiceNumber,
      browserId: this.browserId,
      browserTitle: this.browserTitle,
      operationId: this.operationId,
      shiftId: this.shiftId,
      shiftName: this.shiftName,
      shiftTab: this.shiftTab,
      splitInvoiceId: this.splitInvoiceId,
      splitMoveName: this.splitMoveName,
    };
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
    const navState = (this.router.getCurrentNavigation()?.extras.state ?? history.state) as Record<string, unknown> | undefined;
    this.applyContext(navState);

    const currentPayment = this.payment();
    if (currentPayment && Number(currentPayment.id) !== paymentId) this.payment.set(null);

    const navigationPayment = this.router.getCurrentNavigation()?.extras.state?.['payment'];
    const savedPayment = history.state?.['payment'];
    const listPayment = this.isPaymentListItem(navigationPayment, paymentId)
      ? navigationPayment
      : this.isPaymentListItem(savedPayment, paymentId)
        ? savedPayment
        : null;

    if (listPayment) this.payment.set(this.fromListItem(listPayment));

    const fallback = this.payment();
    this.loadPaymentForm(paymentId, fallback && Number(fallback.id) === paymentId ? fallback : null);
  }

  private applyContext(navState: Record<string, unknown> | undefined): void {
    if (!navState) return;
    if ('invoiceId' in navState) this.invoiceId = (navState['invoiceId'] as string | null) ?? null;
    if ('invoiceNumber' in navState) this.invoiceNumber = (navState['invoiceNumber'] as string | null) ?? null;
    if ('browserId' in navState) this.browserId = (navState['browserId'] as string | null) ?? null;
    if ('browserTitle' in navState) this.browserTitle = (navState['browserTitle'] as string | null) ?? null;
    if ('operationId' in navState) this.operationId = (navState['operationId'] as string | number | null) ?? null;
    if ('shiftId' in navState) this.shiftId = (navState['shiftId'] as string | number | null) ?? null;
    if ('shiftName' in navState) this.shiftName = (navState['shiftName'] as string | null) ?? null;
    if ('shiftTab' in navState) this.shiftTab = (navState['shiftTab'] as string | null) ?? null;
    if ('splitInvoiceId' in navState) this.splitInvoiceId = (navState['splitInvoiceId'] as string | number | null) ?? null;
    if ('splitMoveName' in navState) this.splitMoveName = (navState['splitMoveName'] as string | null) ?? null;
  }

  backToPayments(): void {
    if (this.origin) {
      void this.router.navigate(this.origin.commands, { queryParams: this.origin.queryParams });
      return;
    }
    void this.router.navigate(['/client-customers/payments']);
  }

  backToOriginRecord(): void {
    const origin = this.origin;
    if (!origin?.recordCommands) return;
    void this.router.navigate(origin.recordCommands, { state: origin.recordState });
  }

  backToInvoices(): void {
    void this.router.navigate(['/client-customers/invoices']);
  }

  backToOperations(): void {
    if (this.operationId) {
      void this.router.navigate(['/operation', this.operationId]);
    } else {
      void this.router.navigate(['/operation']);
    }
  }

  backToShift(): void {
    if (this.operationId && this.shiftId) {
      void this.router.navigate([
        '/operation',
        this.operationId,
        'shifts',
        this.shiftId,
        this.shiftTab || 'overview',
      ]);
    } else if (this.operationId) {
      void this.router.navigate(['/operation', this.operationId]);
    } else {
      void this.router.navigate(['/operation']);
    }
  }

  backToSplitInvoice(): void {
    if (this.splitInvoiceId) {
      void this.router.navigate(['/client-customers/invoices/split', this.splitInvoiceId], {
        state: {
          operationId: this.operationId,
          shiftId: this.shiftId,
          shiftName: this.shiftName,
          shiftTab: this.shiftTab,
        },
      });
    } else {
      void this.router.navigate(['/client-customers/invoices']);
    }
  }

  backToInvoice(): void {
    if (this.invoiceId) {
      void this.router.navigate(['/client-customers/invoices/details', this.invoiceId], {
        state: {
          operationId: this.operationId,
          shiftId: this.shiftId,
          shiftName: this.shiftName,
          shiftTab: this.shiftTab,
          splitInvoiceId: this.splitInvoiceId,
          splitMoveName: this.splitMoveName,
        },
      });
    } else {
      void this.router.navigate(['/client-customers/invoices']);
    }
  }

  backToBrowsers(): void {
    void this.router.navigate(['/browsers/browser']);
  }

  backToBrowser(): void {
    void this.router.navigate(['/browsers/browser'], {
      state: {
        browserId: this.browserId,
        browserTitle: this.browserTitle,
      },
    });
  }

  backToBrowserInvoice(): void {
    void this.router.navigate(['/browsers/browser'], {
      state: {
        browserId: this.browserId,
        browserTitle: this.browserTitle,
        invoiceId: this.invoiceId,
      },
    });
  }

  canShowPaymentActions(): boolean {
    if (this.canManagePayments()) return true;
    if (this.shiftId && this.canManageDebitInvoices()) return true;
    return !!this.browserId && this.canManageBrowserSales();
  }

  openApplyInvoiceModal(invoice: AvailableClientInvoiceForPayment): void {
    if (!this.canShowPaymentActions()) return;
    const payment = this.payment();
    const paymentId = Number(payment?.id);
    const moveId = Number(invoice.move_id);
    const maximumAllocation = Math.min(
      this.commonHelper.toNumber(invoice.default_allocation_amount),
      this.commonHelper.toNumber(invoice.outstanding_amount),
      this.getRemainingAmount(),
    );

    if (
      !payment ||
      !Number.isFinite(paymentId) ||
      paymentId <= 0 ||
      !Number.isFinite(moveId) ||
      moveId <= 0 ||
      maximumAllocation <= 0
    ) {
      this.toastService.error('Payment or invoice allocation details are unavailable');
      return;
    }

    const modalRef = this.modalService.open(ApplyClientCustomerPaymentToInvoiceComponent, {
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

  applyJournalEntry(entry: AvailablePaymentJournalEntry): void {
    const payment = this.payment();
    if (!payment || this.isActionLoading() || this.isLoading() || this.getRemainingAmount() <= 0) return;

    this.journalEntries.apply(payment.id, entry, () => {
      if (this.currentRecordId() === payment.id) this.loadPaymentForm(payment.id, payment);
    });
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
    return this.isConfirming() || this.isCancelling() || this.isResettingToDraft() || this.journalEntries.isApplying();
  }

  confirmPayment(): void {
    if (!this.canShowPaymentActions()) return;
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
    if (!this.canShowPaymentActions()) return;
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
    if (!this.canShowPaymentActions()) return;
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

  getPaymentTotal(): number {
    const payment = this.payment();
    return this.commonHelper.toNumber(payment?.payment_amount ?? payment?.amount);
  }

  getAllocatedAmount(): number {
    return this.commonHelper.toNumber(this.payment()?.allocated_amount);
  }

  getRemainingAmount(): number {
    const remainingAmount = this.payment()?.remaining_amount;
    if (remainingAmount !== null && remainingAmount !== undefined) {
      return this.commonHelper.toNumber(remainingAmount);
    }

    return Math.max(0, this.getPaymentTotal() - this.getAllocatedAmount());
  }

  private loadPaymentForm(paymentId: number, fallback: ClientAccountPaymentFormData | null): void {
    const requestId = ++this.formRequestId;
    this.journalEntries.load(null);
    this.isLoading.set(true);
    this.clientCustomerService
      .getClientAccountPaymentForm(paymentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestId !== this.formRequestId) return;
          this.isLoading.set(false);
          const formData = this.unwrapPaymentFormData(response.data);
          if (response.status === false || !formData) {
            if (!this.payment()) {
              this.toastService.error(response.message?.trim() || 'Failed to load payment details');
            } else {
              this.loadAvailableInvoices(this.payment());
            }
            return;
          }

          const payment: ClientAccountPaymentFormData = {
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
          this.paymentImages.set(this.paymentImagesService.mapPaymentImageItems(formData));
          this.loadAvailableInvoices(payment);
          if (this.isPosted(payment.state) && this.getRemainingAmount() > 0) {
            this.journalEntries.load(paymentId);
          }
        },
        error: (error: Error) => {
          if (requestId !== this.formRequestId) return;
          this.isLoading.set(false);
          if (!this.payment()) {
            this.toastService.error(error.message?.trim() || 'Failed to load payment details');
          } else {
            this.loadAvailableInvoices(this.payment());
          }
        },
      });
  }

  private fromListItem(payment: ClientCustomerPaymentListItem): ClientAccountPaymentFormData {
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
      invoices: [],
    };
  }

  private isPaymentListItem(value: unknown, paymentId: number): value is ClientCustomerPaymentListItem {
    return Boolean(value) && typeof value === 'object' && Number((value as ClientCustomerPaymentListItem).id) === paymentId;
  }

  uploadPaymentImages(documents: LogoDocument[]): Promise<void> {
    return this.paymentImagesService.handlePaymentImagesUpload(documents, {
      paymentId: Number(this.payment()?.id),
      isUploading: this.isUploadingImages,
      deletingAttachmentId: this.deletingImageId,
      canModify: this.canShowPaymentActions(),
      getImages: () =>
        this.paymentImages().map((item) => ({
          attachment_id: item.attachment_id ?? null,
          url: item.href || item.src,
          filename: item.alt ?? null,
        })),
      setImages: (images: PaymentImageItem[]) => {
        this.paymentImages.set(this.paymentImagesService.toMultipleImageItems(images));
        this.payment.update((current) => (current ? { ...current, images } : current));
      },
      onSuccess: (message: string) => this.toastService.success(message),
      onError: (error: unknown, fallback: string) =>
        this.toastService.error(extractApiErrorMessage(error, fallback)),
    });
  }

  deletePaymentImage(imageItem: MultipleImageItem): Promise<void> {
    return this.paymentImagesService.handlePaymentImageDelete(imageItem, {
      paymentId: Number(this.payment()?.id),
      isUploading: this.isUploadingImages,
      deletingAttachmentId: this.deletingImageId,
      canModify: this.canShowPaymentActions(),
      getImages: () =>
        this.paymentImages().map((item) => ({
          attachment_id: item.attachment_id ?? null,
          url: item.href || item.src,
          filename: item.alt ?? null,
        })),
      setImages: (images: PaymentImageItem[]) => {
        this.paymentImages.set(this.paymentImagesService.toMultipleImageItems(images));
        this.payment.update((current) => (current ? { ...current, images } : current));
      },
      onSuccess: (message: string) => this.toastService.success(message),
      onError: (error: unknown, fallback: string) =>
        this.toastService.error(extractApiErrorMessage(error, fallback)),
    });
  }

  private loadAvailableInvoices(payment: ClientAccountPaymentFormData | null = this.payment()): void {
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
    this.clientCustomerService
      .getClientAvailableInvoicesForPayment({ payment_id: paymentId, mobile_user_id: mobileUserId })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestId !== this.availableInvoicesRequestId) return;

          this.isAvailableInvoicesLoading.set(false);
          if (response.status === false) {
            this.availableInvoices.set([]);
            this.availableInvoicesLoadFailed.set(true);
            this.toastService.error(response.message?.trim() || 'Failed to load Available invoices');
            return;
          }

          this.availableInvoices.set(this.normalizeAvailableInvoices(response.data));
        },
        error: (error: Error) => {
          if (requestId !== this.availableInvoicesRequestId) return;

          this.isAvailableInvoicesLoading.set(false);
          this.availableInvoices.set([]);
          this.availableInvoicesLoadFailed.set(true);
          this.toastService.error(error.message?.trim() || 'Failed to load Available invoices');
        },
      });
  }

  private unwrapPaymentFormData(data: unknown): ClientAccountPaymentFormData | null {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;

    const responseData = data as Record<string, unknown>;
    const nestedData = responseData['data'];
    const paymentData =
      nestedData && typeof nestedData === 'object' && !Array.isArray(nestedData)
        ? nestedData
        : responseData;

    return paymentData as ClientAccountPaymentFormData;
  }

  private normalizeAvailableInvoices(data: unknown): AvailableClientInvoiceForPayment[] {
    const rows = Array.isArray(data)
      ? data
      : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>)['data'])
        ? ((data as Record<string, unknown>)['data'] as unknown[])
        : [];

    return rows
      .map((value): AvailableClientInvoiceForPayment | null => {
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
      })
      .filter((invoice): invoice is AvailableClientInvoiceForPayment => invoice !== null);
  }

  private executeConfirmPayment(paymentId: number): void {
    this.isConfirming.set(true);
    this.clientCustomerService
      .confirmClientAccountPayment({ id: paymentId })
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
    this.clientCustomerService
      .cancelClientAccountPayment({ id: paymentId })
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
    this.clientCustomerService
      .resetClientAccountPaymentToDraft({ id: paymentId })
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

  printPaymentPdf(): void {
    const paymentId = Number(this.payment()?.id);
    if (!Number.isFinite(paymentId) || paymentId <= 0) {
      this.toastService.error('Payment details not loaded yet');
      return;
    }

    if (this.isPrintingPdf()) return;
    this.isPrintingPdf.set(true);

    this.clientCustomerService
      .printPaymentPdf(paymentId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.isPrintingPdf.set(false);
          printPdfBlobInIframe(blob, 'client-customer-payment-print-frame');
        },
        error: async (err: unknown) => {
          this.isPrintingPdf.set(false);
          this.toastService.error(await extractBlobErrorMessage(err, 'Failed to generate payment PDF'));
        },
      });
  }

  openSendEmailModal(): void {
    this.openComposeModal('email');
  }

  openSendMessageModal(): void {
    this.openComposeModal('message');
  }

  private openComposeModal(mode: 'email' | 'message'): void {
    const payment = this.payment();
    const paymentId = Number(payment?.id);
    if (!Number.isFinite(paymentId) || paymentId <= 0) {
      this.toastService.error('Payment details not loaded yet');
      return;
    }

    const modalRef = this.modalService.open(EmailComposeModalComponent, {
      windowClass: 'email-compose-modal-window',
      size: 'xl',
      centered: true,
      backdrop: 'static',
    });

    modalRef.componentInstance.composeMode = mode;
    modalRef.componentInstance.paymentId = paymentId;
    modalRef.componentInstance.templateType = 'payment';
    modalRef.componentInstance.documentNumber = payment?.name || `PMT-#${paymentId}`;
    modalRef.componentInstance.invoiceData = payment;
    modalRef.componentInstance.partnerId = payment?.mobile_user_id
      ? Number(payment.mobile_user_id)
      : undefined;
    modalRef.componentInstance.partnerName = payment?.mobile_user_name || '';
  }
}
