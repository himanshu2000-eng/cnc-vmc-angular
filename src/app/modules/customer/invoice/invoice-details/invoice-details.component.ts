import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, Validators } from '@angular/forms';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs';
import { CustomerService } from '../../customer.service';
import { SubscriptionService } from '../../../subscription/subscription.service';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { extractApiErrorMessage, isApiSuccess } from '../../../../core/utils/api-error.util';
import { IdName, TaxBreakdownItem } from '../../../../core/models/common.model';
import {
  AccountMoveFormData,
  AccountMoveFormLine,
  AccountMovePayment,
  AdminInvoiceBillSettlementOption,
  AvailableInvoicePayment,
  CreateAccountMoveLine,
  CreateAccountMovePayment,
  InvoiceLineTax,
  InvoiceListItem,
  JournalItem,
  UpdateAccountMoveRequest,
} from '../../customer.model';
import { ServiceProductDropdownItem, TaxDropdownItem } from '../../../subscription/subscription.model';
import { CommonDropdownOption, CommonDropdownValue } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { MakePaymentComponent } from '../make-payment/make-payment.component';
import { RegisterPaymentComponent } from '../register-payment/register-payment.component';
import { AddUpdatePaymentComponent } from '../../payment/add-update-payment/add-update-payment.component';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import { PaymentAllocationDetailModalComponent, PaymentAllocationModalResult } from '../../../../shared/components/payment-allocation-detail-modal/payment-allocation-detail-modal.component';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { buildClientInvoiceConfirmMessage } from '../../../../core/utils/credit-limit-warning.util';
import { toApiDate } from '../../../../shared/utils/date.util';
import { ENTITY_LINK_ORIGIN_KEY, EntityLinkOrigin, readEntityLinkOrigin } from '../../../../shared/utils/entity-route.util';
import { extractBlobErrorMessage, printPdfBlobInIframe } from '../../../../shared/utils/pdf-print.util';
import { AdminEmailComposeModalComponent } from '../../../../shared/components/admin-email-compose-modal/admin-email-compose-modal.component';
import { AdminPaymentTermDropdownItem } from '../../../master-data/pages/payment-terms/payment-terms.model';
import { AdminPaymentTermsService } from '../../../master-data/pages/payment-terms/payment-terms.service';
import { AdminJournalEntriesService } from '../../../accounting/pages/journal-entries/journal-entries.service';
import { JournalEntryDetailData } from '../../../accounting/pages/journal-entries/journal-entries.model';
import { SettleAdminInvoiceBillComponent } from '../settle-admin-invoice-bill/settle-admin-invoice-bill.component';

@Component({
  selector: 'app-invoice-details',
  standalone: false,
  templateUrl: './invoice-details.component.html',
  styleUrl: './invoice-details.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoiceDetailsComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);
  private readonly customerService = inject(CustomerService);
  private readonly modalService = inject(NgbModal);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly paymentTermsService = inject(AdminPaymentTermsService);
  private readonly journalEntriesService = inject(AdminJournalEntriesService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);
  private subscriptionDealerRequestId = 0;

  readonly invoice = signal<AccountMoveFormData | null>(null);
  readonly isLoading = signal(false);
  readonly isEditing = signal(false);
  readonly activeDetailTab = signal<'items' | 'journal_items'>('items');
  readonly taxIncluded = signal(false);
  readonly isSaving = signal(false);
  readonly isConfirming = signal(false);
  readonly isResettingToDraft = signal(false);
  readonly isPrintingPdf = signal(false);
  readonly isSubscriptionsLoading = signal(false);
  readonly isSubscriptionDealerLoading = signal(false);
  readonly isServiceProductsLoading = signal(false);
  readonly isTaxesLoading = signal(false);
  readonly isPaymentTermsLoading = signal(false);
  readonly paymentTermsLoadFailed = signal(false);
  readonly isLineDropdownOpen = signal(false);
  readonly subscriptions = signal<IdName[]>([]);
  readonly serviceProducts = signal<ServiceProductDropdownItem[]>([]);
  readonly taxes = signal<TaxDropdownItem[]>([]);
  readonly paymentTerms = signal<AdminPaymentTermDropdownItem[]>([]);
  readonly selectedSubscriptionDealerName = signal('');
  readonly availablePayments = signal<AvailableInvoicePayment[]>([]);
  readonly isAvailablePaymentsLoading = signal(false);
  readonly availablePaymentsLoadFailed = signal(false);
  readonly availableBills = signal<AdminInvoiceBillSettlementOption[]>([]);
  readonly isAvailableBillsLoading = signal(false);
  readonly availableBillsLoadFailed = signal(false);
  readonly appliedPaymentAmounts = signal<Record<number, number>>({});
  readonly deletingPaymentRelationId = signal<number | null>(null);
  readonly unreconcilingNetOff = signal(false);
  subscriptionId: string | null = null;
  subscriptionNumber: string | null = null;
  origin: EntityLinkOrigin | null = null;
  readonly currentInvoiceId = signal<number | null>(null);
  readonly invoiceIds = signal<number[]>([]);
  private availablePaymentsRequestId = 0;
  private availableBillsRequestId = 0;
  private invoiceFormRequestId = 0;

  readonly subscriptionLinkOrigin = computed<EntityLinkOrigin>(() => {
    const item = this.invoice();
    return {
      label: 'Invoices',
      commands: ['/customers', 'invoices'],
      iconSrc: 'assets/customer_invoice.png',
      recordLabel: item?.name ?? null,
      recordCommands: item?.id ? ['/customers', 'invoices', 'details', item.id] : ['/customers', 'invoices'],
    };
  });

  readonly customerLinkOrigin = computed<EntityLinkOrigin>(() => {
    const item = this.invoice();
    return {
      label: 'Invoices',
      commands: ['/customers', 'invoices'],
      iconSrc: 'assets/customer_invoice.png',
      recordLabel: item?.name ?? null,
      recordCommands: item?.id ? ['/customers', 'invoices', 'details', item.id] : ['/customers', 'invoices'],
    };
  });

  readonly paymentLinkOrigin = computed<EntityLinkOrigin>(() => {
    const item = this.invoice();
    return {
      label: 'Invoices',
      commands: ['/customers', 'invoices'],
      iconSrc: 'assets/customer_invoice.png',
      recordLabel: item?.name ?? null,
      recordCommands: item?.id ? ['/customers', 'invoices', 'details', item.id] : ['/customers', 'invoices'],
    };
  });

  readonly editForm = this.formBuilder.group({
    subscription_id: [null as number | null, [Validators.required, Validators.min(1)]],
    mobile_user_id: [null as number | null],
    move_date: [''],
    payment_term_id: [null as number | null, [Validators.required, Validators.min(1)]],
    lines: this.formBuilder.array([]),
  });

  readonly productDropdownOptions = computed<CommonDropdownOption[]>(() =>
    this.serviceProducts().map((product) => ({
      id: product.id,
      name: product.name,
      subtitle: this.formatAmount(product.price),
    })),
  );

  readonly taxDropdownOptions = computed<CommonDropdownOption[]>(() =>
    this.taxes().map((tax) => ({
      suffix: tax.is_vat === true ? '(VAT)' : undefined,
      id: tax.id,
      name: tax.name,
      subtitle: `${this.commonHelper.toNumber(tax.percentage)}%`,
    })),
  );

  readonly paymentTermDropdownOptions = computed<CommonDropdownOption[]>(() =>
    this.paymentTerms().map((term) => ({
      id: term.id,
      name: term.name,
      subtitle: `${this.commonHelper.toNumber(term.days)} days`,
    })),
  );

  readonly selectedSubscriptionLabel = computed(() =>
    this.getSelectedOptionLabel(this.subscriptions(), this.editForm.controls.subscription_id.value) ??
    this.invoice()?.subscription_name ??
    '',
  );

  readonly selectedMobileUserLabel = computed(() =>
    this.selectedSubscriptionDealerName() || this.invoice()?.mobile_user_name || '',
  );

  readonly selectedPaymentTermLabel = computed(
    () =>
      this.paymentTerms().find(
        (term) => Number(term.id) === Number(this.editForm.controls.payment_term_id.value),
      )?.name ??
      this.invoice()?.payment_term_name ??
      '',
  );

  get editLines(): FormArray {
    return this.editForm.controls.lines;
  }

  ngOnInit(): void {
    this.origin = readEntityLinkOrigin(this.router);
    const navState = (this.router.getCurrentNavigation()?.extras.state ?? history.state) as Record<string, unknown> | undefined;
    const shouldOpenJournalTab = Boolean(
      navState?.['openJournalTab'] ||
      navState?.['onlyJournalTab'] ||
      this.origin?.commands?.[0]?.toString().includes('journal-entries')
    );
    if (shouldOpenJournalTab) {
      this.activeDetailTab.set('journal_items');
    }

    const stateIds = history.state?.invoiceIds;
    if (Array.isArray(stateIds) && stateIds.length > 0) {
      this.invoiceIds.set(
        stateIds
          .map((id: unknown) => Number(id))
          .filter((id: number) => Number.isFinite(id) && id > 0),
      );
    }

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const invoiceId = Number(params.get('id'));
      if (!Number.isFinite(invoiceId) || invoiceId <= 0) return;

      this.currentInvoiceId.set(invoiceId);
      if (shouldOpenJournalTab) {
        this.activeDetailTab.set('journal_items');
      }
      this.loadInvoiceData(invoiceId);
    });
  }

  canNavigatePrevious(): boolean {
    if (this.isNavigationBlocked()) return false;
    const index = this.getCurrentInvoiceIndex();
    return index > 0;
  }

  canNavigateNext(): boolean {
    if (this.isNavigationBlocked()) return false;
    const ids = this.invoiceIds();
    const index = this.getCurrentInvoiceIndex();
    return index >= 0 && index < ids.length - 1;
  }

  onPreviousInvoice(): void {
    const ids = this.invoiceIds();
    const index = this.getCurrentInvoiceIndex();
    if (index > 0) this.openInvoice(ids[index - 1]);
  }

  onNextInvoice(): void {
    const ids = this.invoiceIds();
    const index = this.getCurrentInvoiceIndex();
    if (index >= 0 && index < ids.length - 1) this.openInvoice(ids[index + 1]);
  }

  private isNavigationBlocked(): boolean {
    return this.isEditing() || this.isSaving() || this.isConfirming() || this.isResettingToDraft();
  }

  private openInvoice(invoiceId: number): void {
    if (this.isNavigationBlocked()) return;

    void this.router.navigate(['/customers', 'invoices', 'details', invoiceId], {
      state: {
        invoiceIds: this.invoiceIds(),
        subscriptionId: this.subscriptionId,
        subscriptionNumber: this.subscriptionNumber,
        origin: this.origin,
      },
    });
  }

  private getCurrentInvoiceIndex(): number {
    const currentId = this.currentInvoiceId();
    if (!currentId) return -1;
    return this.invoiceIds().indexOf(currentId);
  }

  private loadInvoiceData(invoiceId: number): void {
    this.subscriptionId = history.state?.subscriptionId ?? this.subscriptionId;
    this.subscriptionNumber = history.state?.subscriptionNumber ?? this.subscriptionNumber;

    const currentInvoice = this.invoice();
    if (currentInvoice && Number(currentInvoice.id) !== invoiceId) {
      this.invoice.set(null);
      this.isEditing.set(false);
      this.isLineDropdownOpen.set(false);
      this.editForm.reset();
      this.editLines.clear();
    }

    const navigationInvoice = this.router.getCurrentNavigation()?.extras.state?.['invoice'];
    const savedInvoice = history.state?.invoice;
    const listInvoice = this.isInvoiceListItem(navigationInvoice, invoiceId)
      ? navigationInvoice
      : this.isInvoiceListItem(savedInvoice, invoiceId)
        ? savedInvoice
        : null;

    if (listInvoice) {
      const invoice = this.fromListItem(listInvoice);
      this.setInvoice(invoice);
      this.setAppliedPayments(invoice.payments);
      this.loadAvailablePayments(invoice);
      this.loadAvailableBills(invoice);
    }

    const fallback = this.invoice();
    this.loadInvoiceForm(invoiceId, fallback && Number(fallback.id) === invoiceId ? fallback : null);
  }

  backToInvoices(): void {
    if (this.origin) {
      void this.router.navigate(this.origin.commands);
      return;
    }
    void this.router.navigate(['/customers', 'invoices']);
  }

  backToOriginRecord(): void {
    const origin = this.origin;
    if (!origin?.recordCommands) return;
    void this.router.navigate(origin.recordCommands, { state: origin.recordState });
  }

  backToSubscriptions(): void {
    void this.router.navigate(['/subscriptions']);
  }

  backToSubscription(): void {
    void this.router.navigate(['/subscriptions/details', this.subscriptionId]);
  }

  isDraft(state: string | null | undefined): boolean {
    return state?.trim().toLowerCase() === 'draft';
  }

  startEditing(): void {
    const invoice = this.invoice();
    if (!invoice || !this.isDraft(invoice.state) || this.isLoading() || this.isSaving()) return;

    this.taxIncluded.set(Boolean(invoice.tax_included));
    this.editForm.patchValue({
      subscription_id: invoice.subscription_id,
      mobile_user_id: invoice.mobile_user_id ?? null,
      move_date: invoice.move_date ?? this.getToday(),
      payment_term_id: this.commonHelper.toPositiveNumber(invoice.payment_term_id),
    });
    this.selectedSubscriptionDealerName.set(invoice.mobile_user_name ?? '');
    this.editLines.clear();
    for (const line of invoice.lines ?? []) {
      this.editLines.push(this.createEditLine(line));
    }

    this.setAppliedPayments(invoice.payments);
    this.isEditing.set(true);
    this.loadSubscriptions();
    this.loadServiceProducts();
    this.loadTaxes();
    this.loadPaymentTerms();
  }

  setTaxIncluded(included: boolean): void {
    if (!this.isEditing() || this.isSaving() || this.taxIncluded() === included) return;
    this.taxIncluded.set(included);
    for (let index = 0; index < this.editLines.length; index += 1) {
      this.recalculateEditLine(index);
    }
  }

  cancelEditing(): void {
    if (this.isSaving()) return;

    this.isEditing.set(false);
    this.isLineDropdownOpen.set(false);
    this.editForm.reset();
    this.editLines.clear();
    this.setAppliedPayments(this.invoice()?.payments);
  }

  confirmInvoice(): void {
    const invoice = this.invoice();
    if (!invoice || !this.isDraft(invoice.state) || this.isConfirming() || this.isSaving()) return;

    this.isConfirming.set(true);
    this.customerService
      .getAccountMoveForm(invoice.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isConfirming.set(false);
          const rawData = this.unwrapFormData(response.data);
          const currentInvoice = rawData ? this.mergeInvoiceForm(rawData, invoice) : invoice;
          if (rawData) {
            this.setInvoice(currentInvoice);
          }
          this.openConfirmModal(currentInvoice);
        },
        error: (error: Error) => {
          this.isConfirming.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to load invoice details');
        },
      });
  }

  private openConfirmModal(invoice: AccountMoveFormData): void {
    if (!this.isDraft(invoice.state)) {
      this.toastService.error('Invoice is not in draft state');
      return;
    }

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Confirm Invoice';
    modalRef.componentInstance.message = buildClientInvoiceConfirmMessage(
      invoice.amount_residual,
      invoice.customer,
    );
    modalRef.componentInstance.confirmLabel = 'Confirm';
    modalRef.componentInstance.cancelLabel = 'Cancel';
    modalRef.componentInstance.variant = 'warning';
    modalRef.componentInstance.iconName = 'alert-triangle';

    modalRef.result.then((confirmed) =>
      confirmed && this.executeConfirmInvoice(invoice)).catch(() => { });
  }

  resetToDraft(): void {
    const invoice = this.invoice();
    if (!invoice || this.isDraft(invoice.state) || this.isResettingToDraft() || this.isSaving() || this.isConfirming()) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Reset to Draft';
    modalRef.componentInstance.message = 'Are you sure you want to reset this invoice to draft?';
    modalRef.componentInstance.confirmLabel = 'Reset to Draft';
    modalRef.componentInstance.cancelLabel = 'Cancel';
    modalRef.componentInstance.variant = 'warning';
    modalRef.componentInstance.iconName = 'alert-triangle';

    modalRef.result.then((confirmed) => {
      if (confirmed) {
        this.executeResetToDraft(invoice);
      }
    }).catch(() => { });
  }

  addEditLine(): void {
    this.editLines.push(this.createEditLine());
  }

  removeEditLine(index: number): void {
    if (index >= 0 && index < this.editLines.length) this.editLines.removeAt(index);
  }

  onSubscriptionSelected(value: CommonDropdownValue | null): void {
    const subscriptionId = Number(value);

    this.editForm.controls.mobile_user_id.setValue(null);
    this.selectedSubscriptionDealerName.set('');
    this.appliedPaymentAmounts.set({});
    this.loadAvailablePayments();

    if (!Number.isFinite(subscriptionId) || subscriptionId <= 0) return;

    this.loadSubscriptionDealer(subscriptionId);
  }

  onLineProductSelected(index: number, value: CommonDropdownValue | null): void {
    const line = this.editLines.at(index);
    const product = this.serviceProducts().find((item) => item.id === Number(value));
    if (!line || !product) return;

    line.patchValue({
      product_name: product.name,
      price: product.price,
      tax_ids: this.commonHelper.getServiceProductTaxIds(product),
    });
    this.recalculateEditLine(index);
  }

  onLineTaxesSelected(index: number, values: CommonDropdownValue[]): void {
    const line = this.editLines.at(index);
    if (!line) return;

    line.get('tax_ids')?.setValue(values.map(Number).filter((id) => id > 0));
    this.recalculateEditLine(index);
  }

  private updateLineField(index: number, field: 'quantity' | 'price', value: string): void {
    const line = this.editLines.at(index);
    if (!line) return;
    line.get(field)?.setValue(value, { emitEvent: false });
    this.recalculateEditLine(index);
  }

  onLineQuantityChanged(index: number, value: string): void {
    this.updateLineField(index, 'quantity', value);
  }

  onLinePriceChanged(index: number, value: string): void {
    this.updateLineField(index, 'price', value);
  }

  onLineDropdownOpenStateChange(isOpen: boolean): void {
    this.isLineDropdownOpen.set(isOpen);
  }

  openMakePaymentModal(payment: AvailableInvoicePayment): void {
    const invoice = this.invoice();
    if (!invoice || this.isDraft(invoice.state)) return;

    const moveId = Number(invoice.id);

    const modalRef = this.modalService.open(MakePaymentComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: false,
    });
    modalRef.componentInstance.moveId = moveId;
    modalRef.componentInstance.payment = payment;
    modalRef.closed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.loadInvoiceForm(moveId, this.invoice() ?? invoice);
    });
  }

  openBillSettlementModal(bill: AdminInvoiceBillSettlementOption): void {
    const invoice = this.invoice();
    if (!invoice || this.isDraft(invoice.state)) return;

    const moveId = Number(invoice.id);
    const modalRef = this.modalService.open(SettleAdminInvoiceBillComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: false,
    });
    modalRef.componentInstance.invoiceId = moveId;
    modalRef.componentInstance.invoiceAmountDue = this.getInvoiceAmountDue();
    modalRef.componentInstance.bill = bill;
    modalRef.closed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.loadInvoiceForm(moveId, this.invoice() ?? invoice);
    });
  }

  openRegisterPaymentModal(): void {
    const invoice = this.invoice();
    if (!invoice || this.isDraft(invoice.state) || this.isPaid(invoice.payment_status, invoice.amount_residual)) return;

    const moveId = Number(invoice.id);
    const mobileUserId = Number(invoice.mobile_user_id);
    if (!Number.isFinite(moveId) || moveId <= 0 || !Number.isFinite(mobileUserId) || mobileUserId <= 0) {
      this.toastService.error('Invoice customer is required to register payment');
      return;
    }

    const modalRef = this.modalService.open(RegisterPaymentComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: false,
    });
    modalRef.componentInstance.moveId = moveId;
    modalRef.componentInstance.mobileUserId = mobileUserId;
    modalRef.componentInstance.mobileUserName = invoice.mobile_user_name?.trim() ?? '';
    modalRef.componentInstance.invoiceName = invoice.name?.trim() || `Invoice #${invoice.id}`;
    modalRef.componentInstance.amountDue = this.getInvoiceAmountDue();
    modalRef.closed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.loadInvoiceForm(moveId, this.invoice() ?? invoice);
    });
  }

  openAddPaymentModal(): void {
    const invoice = this.invoice();
    if (!invoice || this.isDraft(invoice.state)) return;

    const dealerId = Number(invoice.mobile_user_id);
    const modalRef = this.modalService.open(AddUpdatePaymentComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.preselectedDealerId = dealerId;
    modalRef.componentInstance.preselectedDealerName = invoice.mobile_user_name?.trim() ?? '';
    modalRef.componentInstance.lockDealer = true;
    modalRef.componentInstance.createPosted = true;
    modalRef.closed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.loadInvoiceForm(invoice.id, invoice);
    });
  }

  openPaymentAllocationDetail(payment: AccountMovePayment): void {
    const journalEntryId = Number(payment.journal_entry_id);
    if (Number.isFinite(journalEntryId) && journalEntryId > 0) {
      this.loadJournalEntryAllocation(payment, journalEntryId);
      return;
    }

    const modalRef = this.modalService.open(PaymentAllocationDetailModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.payment = payment;
    modalRef.componentInstance.invoiceName = this.invoice()?.name;
    modalRef.componentInstance.isDeleting = this.deletingPaymentRelationId() !== null;

    modalRef.result.then((result: PaymentAllocationModalResult) => {
      if (!result) return;
      if (result.action === 'view' && payment.payment_id) {
        const invoice = this.invoice();
        void this.router.navigate(['/customers/payments/details', payment.payment_id], {
          state: {
            invoiceId: this.route.snapshot.paramMap.get('id'),
            invoiceNumber: invoice?.name,
            subscriptionId: this.subscriptionId,
            subscriptionNumber: this.subscriptionNumber,
          },
        });
      } else if (result.action === 'delete') {
        this.openDeletePaymentRelationConfirm(payment);
      }
    }).catch(() => { });
  }

  private loadJournalEntryAllocation(payment: AccountMovePayment, journalEntryId: number): void {
    const invoiceId = this.invoice()?.id;
    this.journalEntriesService
      .getJournalEntryDetails(journalEntryId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          const data = response.data ?? ((response as any).journal_entry_id
            ? (response as unknown as JournalEntryDetailData)
            : null);
          if (response.status === false || !data) {
            this.toastService.error(response.message?.trim() || 'Failed to load journal entry details');
            return;
          }

          const modalRef = this.modalService.open(PaymentAllocationDetailModalComponent, {
            centered: true,
            backdrop: 'static',
          });
          modalRef.componentInstance.payment = payment;
          modalRef.componentInstance.invoiceName = this.invoice()?.name;
          modalRef.componentInstance.isJournalEntry = true;
          modalRef.componentInstance.canUnreconcileNetOff = data.is_netting_off === true &&
            this.authService.hasPermission('admin_manage_subscription');
          modalRef.componentInstance.isDeleting = this.unreconcilingNetOff();
          modalRef.componentInstance.journalEntryId = Number(data.journal_entry_id ?? journalEntryId);
          modalRef.componentInstance.journalEntryName = data.journal_entry_name;
          modalRef.componentInstance.journalEntryDate = data.journal_entry_date;
          modalRef.componentInstance.journalEntryAmount = (data.journal_items ?? []).reduce(
            (total, line) => total + this.commonHelper.toNumber(line.debit),
            0,
          );
          modalRef.result.then((result: PaymentAllocationModalResult) => {
            if (result?.action === 'unreconcile-net-off' && invoiceId && result.journalEntryId) {
              this.confirmUnreconcileNetOff(invoiceId, result.journalEntryId);
              return;
            }
            if (result?.action !== 'view-journal-entry' || !result.journalEntryId) return;
            const invoice = this.invoice();
            const origin: EntityLinkOrigin = {
              label: 'Invoices',
              commands: ['/customers', 'invoices', 'details', invoice?.id ?? this.route.snapshot.paramMap.get('id') ?? ''],
              iconSrc: 'assets/customer_invoice.png',
              recordLabel: invoice?.name,
            };
            void this.router.navigate(['/accounting', 'journal-entries', 'details', result.journalEntryId], {
              state: { type: 'customer', [ENTITY_LINK_ORIGIN_KEY]: origin },
            });
          }).catch(() => {});
        },
        error: (error: Error) => {
          this.toastService.error(error.message?.trim() || 'Failed to load journal entry details');
        },
      });
  }

  private confirmUnreconcileNetOff(moveId: number, journalEntryId: number): void {
    if (this.invoice()?.id !== moveId || this.unreconcilingNetOff() ||
        !this.authService.hasPermission('admin_manage_subscription')) return;

    const confirmation = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    confirmation.componentInstance.title = 'Are you sure you want to unreconcile this Netting-off?';
    confirmation.componentInstance.message = '';
    confirmation.componentInstance.confirmLabel = 'Unreconcile';
    confirmation.componentInstance.variant = 'destructive';
    void confirmation.result.then((confirmed) => {
      if (confirmed) this.unreconcileNetOff(moveId, journalEntryId);
    }, () => {});
  }

  private unreconcileNetOff(moveId: number, journalEntryId: number): void {
    if (this.invoice()?.id !== moveId || this.unreconcilingNetOff()) return;

    const fallback = 'Netting-off settlement could not be unreconciled.';
    this.unreconcilingNetOff.set(true);
    this.journalEntriesService.unreconcileNetOff(moveId, journalEntryId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.unreconcilingNetOff.set(false);
          if (!isApiSuccess(response)) {
            this.toastService.error(response?.message || fallback);
            return;
          }

          this.toastService.success(response.message || 'Netting-off settlement unreconciled successfully.');
          const record = this.invoice();
          if (record?.id === moveId) this.loadInvoiceForm(moveId, record);
        },
        error: (error: unknown) => {
          this.unreconcilingNetOff.set(false);
          this.toastService.error(extractApiErrorMessage(error, fallback));
        },
      });
  }

  openDeletePaymentRelationConfirm(payment: AccountMovePayment): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Delete Payment Allocation?';
    modalRef.componentInstance.message = 'Are you sure you want to remove this payment allocation? This action cannot be undone.';
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.result.then((confirmed) => confirmed && this.deletePaymentRelation(payment))
      .catch(() => { });
  }

  getAppliedPaymentsTotal(): number {
    return this.commonHelper.roundAmount(
      Object.values(this.appliedPaymentAmounts()).reduce((total, amount) => total + this.commonHelper.toNumber(amount), 0),
    );
  }

  getInvoicePaidAmount(): number {
    const paidAmount = this.invoice()?.paid_amount;
    if (!this.isEditing() && paidAmount !== null && paidAmount !== undefined) {
      return this.commonHelper.toNumber(paidAmount);
    }

    return this.getAppliedPaymentsTotal();
  }

  getInvoiceTotal(): number {
    return this.isEditing() ? this.commonHelper.roundAmount(this.getEditLinesTotal('amount_total')) : this.commonHelper.toNumber(this.invoice()?.amount_total);
  }

  getInvoiceUntaxedAmount(): number {
    return this.isEditing()
      ? this.commonHelper.roundAmount(this.getEditLinesTotal('amount_untaxed'))
      : this.commonHelper.toNumber(this.invoice()?.amount_untaxed);
  }

  getTaxBreakdown(): TaxBreakdownItem[] {
    if (this.isEditing()) {
      return this.commonHelper.buildTaxBreakdown(this.editLines.getRawValue(), this.taxes());
    }
    const list = this.invoice()?.tax_breakdown ?? [];
    return list.filter((tax) => tax && Number(tax.id) > 0 && Boolean(String(tax.name || '').trim()));
  }

  getInvoiceTaxes(): number {
    return this.isEditing() ? this.commonHelper.roundAmount(this.getEditLinesTotal('amount_tax')) : this.commonHelper.toNumber(this.invoice()?.amount_tax);
  }

  getInvoiceAmountDue(): number {
    const residualAmount = this.invoice()?.amount_residual;
    if (!this.isEditing() && residualAmount !== null && residualAmount !== undefined) {
      return Math.max(0, this.commonHelper.toNumber(residualAmount));
    }

    return Math.max(0, this.commonHelper.roundAmount(this.getInvoiceTotal() - this.getInvoicePaidAmount()));
  }

  retryLoadAvailablePayments(): void {
    this.loadAvailablePayments();
  }

  retryLoadAvailableBills(): void {
    this.loadAvailableBills();
  }

  retryLoadPaymentTerms(): void {
    this.loadPaymentTerms();
  }

  saveInlineEdit(): void {
    const invoice = this.invoice();
    if (!invoice || this.isSaving()) return;

    if (this.editForm.controls.subscription_id.invalid) {
      this.editForm.controls.subscription_id.markAsTouched();
      this.toastService.error('Select a subscription before saving');
      return;
    }

    if (this.editForm.controls.payment_term_id.invalid) {
      this.editForm.controls.payment_term_id.markAsTouched();
      this.toastService.error('Select a payment term before saving');
      return;
    }

    const payload = this.createUpdatePayload(invoice);
    if (!payload) {
      this.toastService.error('Invoice details are incomplete');
      return;
    }

    if (Object.keys(payload).length <= 1) {
      this.toastService.info('No changes detected');
      this.isEditing.set(false);
      this.isLineDropdownOpen.set(false);
      return;
    }

    this.isSaving.set(true);
    this.customerService.updateAccountMove(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSaving.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to update invoice');
          return;
        }

        const updatedInvoice = this.createEditedInvoice(invoice);
        this.setInvoice(updatedInvoice);
        this.isEditing.set(false);
        this.isLineDropdownOpen.set(false);
        this.toastService.success(response.message?.trim() || 'Invoice updated successfully');
        this.loadInvoiceForm(updatedInvoice.id, updatedInvoice);
      },
      error: (error: Error) => {
        this.isSaving.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to update invoice');
      },
    });
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount);
  }

  getStateLabel(state: string | null | undefined): string {
    return this.commonHelper.getStateLabel(state);
  }

  getPaymentStatusTone(status: string | null | undefined): string {
    return this.commonHelper.getPaymentStatusTone(status);
  }

  isPaid(status?: string | null, residual?: number | null): boolean {
    return this.commonHelper.isPaidStatus(status, residual);
  }

  getStatusTone(state: string | null | undefined): string {
    return this.commonHelper.getStatusTone(state);
  }

  getProductName(line: AccountMoveFormLine): string {
    return line.product_name?.trim() || (line.product_id ? `Product #${line.product_id}` : '-');
  }

  getLineQuantity(line: AccountMoveFormLine): number {
    return this.toPositiveNumber(line.quantity, 1);
  }

  getLineTaxes(line: AccountMoveFormLine): InvoiceLineTax[] {
    if (Array.isArray(line.taxes) && line.taxes.length) return line.taxes;

    const taxIds = line.tax_ids?.length ? line.tax_ids : line.tax_id ? [line.tax_id] : [];
    return taxIds.map((id) => ({ id, name: `Tax #${id}` }));
  }

  getLineUntaxedAmount(line: AccountMoveFormLine): number | null {
    const providedAmount = line.untaxed_amount ?? line.amount_untaxed;
    if (providedAmount !== null && providedAmount !== undefined) return providedAmount;

    const price = Number(line.price);
    const quantity = this.toPositiveNumber(line.quantity, 1);
    return Number.isFinite(price) ? this.commonHelper.roundAmount(quantity * price) : null;
  }

  getLineTaxAmount(line: AccountMoveFormLine): number | null {
    return line.tax_amount ?? line.amount_tax ?? null;
  }

  getLineTotalAmount(line: AccountMoveFormLine): number | null {
    const providedAmount = line.subtotal ?? line.amount_total;
    if (providedAmount !== null && providedAmount !== undefined) return providedAmount;

    const untaxedAmount = this.getLineUntaxedAmount(line);
    const taxAmount = this.getLineTaxAmount(line);
    return untaxedAmount !== null && taxAmount !== null ? untaxedAmount + taxAmount : untaxedAmount;
  }

  getEditLinesTotal(controlName: 'amount_untaxed' | 'amount_tax' | 'amount_total'): number {
    return this.editLines.controls.reduce(
      (total, line) => total + this.commonHelper.toNumber(line.get(controlName)?.value),
      0,
    );
  }

  private onInvoiceActionSuccess(updatedInvoice: AccountMoveFormData, message: string): void {
    this.setInvoice(updatedInvoice);
    this.toastService.success(message);
    this.loadInvoiceForm(updatedInvoice.id, updatedInvoice);
  }

  private executeConfirmInvoice(invoice: AccountMoveFormData): void {
    this.isConfirming.set(true);
    this.customerService.confirmAccountMove({ move_id: invoice.id, id: invoice.id }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isConfirming.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to confirm invoice');
          return;
        }

        const confirmedInvoice = { ...invoice, state: 'posted' };
        this.onInvoiceActionSuccess(
          confirmedInvoice,
          response.message?.trim() || 'Invoice confirmed successfully',
        );
      },
      error: (error: Error) => {
        this.isConfirming.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to confirm invoice');
      },
    });
  }

  private executeResetToDraft(invoice: AccountMoveFormData): void {
    this.isResettingToDraft.set(true);
    this.customerService
      .resetAccountMoveToDraft({ id: invoice.id })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isResettingToDraft.set(false);
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to reset invoice to draft');
            return;
          }

          const draftInvoice = { ...invoice, state: 'draft' };
          this.onInvoiceActionSuccess(
            draftInvoice,
            response.message?.trim() || 'Invoice reset to draft successfully',
          );
        },
        error: (error: any) => {
          this.isResettingToDraft.set(false);
          this.toastService.error(error?.error?.message || error?.message || 'Failed to reset invoice to draft');
        },
      });
  }

  private loadSubscriptionDealer(subscriptionId: number): void {
    const requestId = ++this.subscriptionDealerRequestId;
    this.isSubscriptionDealerLoading.set(true);
    this.subscriptionService
      .getSubscriptionForm(subscriptionId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestId !== this.subscriptionDealerRequestId) return;

          this.isSubscriptionDealerLoading.set(false);
          const subscription = response.data;
          const dealerId = Number(subscription?.mobile_user_id);
          if (response.status && subscription && Number.isFinite(dealerId) && dealerId > 0) {
            this.editForm.controls.mobile_user_id.setValue(dealerId);
            this.selectedSubscriptionDealerName.set(subscription.mobile_user_name?.trim() ?? '');
            this.loadAvailablePayments();
          } else {
            this.toastService.error(response.message?.trim() || 'Failed to load the subscription customer');
          }
        },
        error: (error: Error) => {
          if (requestId !== this.subscriptionDealerRequestId) return;

          this.isSubscriptionDealerLoading.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to load the subscription customer');
        },
      });
  }

  private loadInvoiceForm(invoiceId: number, fallback: AccountMoveFormData | null): void {
    const requestId = ++this.invoiceFormRequestId;
    this.isLoading.set(true);
    this.customerService.getAccountMoveForm(invoiceId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (requestId !== this.invoiceFormRequestId) return;
        this.isLoading.set(false);
        const rawData = this.unwrapFormData(response.data);
        if (response.status === false || !rawData) {
          this.showInvoiceLoadError(response.message?.trim() || 'Failed to load invoice details');
          return;
        }

        const invoice = this.mergeInvoiceForm(rawData, fallback);
        this.setInvoice(invoice);
        this.setAppliedPayments(invoice.payments);
        this.loadAvailablePayments(invoice);
        this.loadAvailableBills(invoice);
      },
      error: (error: Error) => {
        if (requestId !== this.invoiceFormRequestId) return;
        this.isLoading.set(false);
        this.showInvoiceLoadError(error.message?.trim() || 'Failed to load invoice details');
      },
    });
  }

  private loadSubscriptions(): void {
    this.isSubscriptionsLoading.set(true);
    this.customerService.getSubscriptionDropdownList().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubscriptionsLoading.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to load subscriptions');
          return;
        }

        this.subscriptions.set(this.getValidOptions(response.data));

        const subscriptionId = Number(this.editForm.controls.subscription_id.value);
        const dealerId = Number(this.editForm.controls.mobile_user_id.value);
        if (
          this.isEditing() &&
          Number.isFinite(subscriptionId) &&
          subscriptionId > 0 &&
          (!Number.isFinite(dealerId) || dealerId <= 0)
        ) {
          this.loadSubscriptionDealer(subscriptionId);
        }
      },
      error: (error: Error) => {
        this.isSubscriptionsLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to load subscriptions');
      },
    });
  }

  private loadServiceProducts(): void {
    this.isServiceProductsLoading.set(true);
    this.subscriptionService.getServiceProductDropdownList('sales').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isServiceProductsLoading.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to load products');
          return;
        }

        this.serviceProducts.set(
          (response.data ?? []).filter((product) => Number(product.id) > 0 && Boolean(product.name?.trim())),
        );
      },
      error: (error: Error) => {
        this.isServiceProductsLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to load products');
      },
    });
  }

  private loadTaxes(): void {
    this.isTaxesLoading.set(true);
    this.subscriptionService.getTaxDropdownList('sales').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isTaxesLoading.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to load taxes');
          return;
        }

        this.taxes.set(this.getValidOptions(response.data));
        for (let index = 0; index < this.editLines.length; index += 1) {
          this.recalculateEditLine(index);
        }
      },
      error: (error: Error) => {
        this.isTaxesLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to load taxes');
      },
    });
  }

  private loadPaymentTerms(): void {
    this.isPaymentTermsLoading.set(true);
    this.paymentTermsLoadFailed.set(false);

    this.paymentTermsService
      .getPaymentTermDropdown()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isPaymentTermsLoading.set(false);
          if (response.status === false) {
            this.paymentTermsLoadFailed.set(true);
            return;
          }

          this.paymentTerms.set(
            (response.data ?? []).filter(
              (term) => Number(term.id) > 0 && Boolean(term.name?.trim()),
            ),
          );
        },
        error: () => {
          this.isPaymentTermsLoading.set(false);
          this.paymentTermsLoadFailed.set(true);
        },
      });
  }

  private createEditLine(line?: AccountMoveFormLine) {
    const quantity = this.toPositiveNumber(line?.quantity, 1);
    const price = this.commonHelper.toNumber(line?.price);
    const taxIds = line?.tax_ids ?? line?.taxes?.map((tax) => tax.id) ?? (line?.tax_id ? [line.tax_id] : []);
    const amountUntaxed = this.commonHelper.toNumber(line?.untaxed_amount ?? line?.amount_untaxed ?? price);
    const amountTax = this.commonHelper.toNumber(line?.tax_amount ?? line?.amount_tax);

    return this.formBuilder.group({
      product_id: [line?.product_id ?? null],
      product_name: [line?.product_name ?? this.getProductName(line ?? { product_id: null, quantity: null, price: null })],
      quantity: [quantity, [Validators.required, Validators.min(0.001)]],
      price: [price, [Validators.min(0)]],
      tax_ids: [taxIds],
      amount_untaxed: [amountUntaxed],
      amount_tax: [amountTax],
      amount_total: [this.commonHelper.toNumber(line?.subtotal ?? line?.amount_total ?? amountUntaxed + amountTax)],
    });
  }

  private recalculateEditLine(index: number): void {
    const line = this.editLines.at(index);
    if (!line) return;

    const quantity = this.toPositiveNumber(line.get('quantity')?.value, 1);
    const price = this.commonHelper.toNumber(line.get('price')?.value);
    const taxIds = Array.isArray(line.get('tax_ids')?.value)
      ? (line.get('tax_ids')?.value as CommonDropdownValue[]).map(Number)
      : [];
    const taxPercentage = this.taxes()
      .filter((tax) => taxIds.includes(tax.id))
      .reduce((total, tax) => total + this.commonHelper.toNumber(tax.percentage), 0);
    const rate = taxPercentage / 100;
    const lineBase = this.commonHelper.roundAmount(price * quantity);

    let amountUntaxed: number;
    let amountTax: number;
    let amountTotal: number;

    if (this.taxIncluded()) {
      amountTotal = lineBase;
      amountUntaxed = rate > 0
        ? this.commonHelper.roundAmount(amountTotal / (1 + rate))
        : amountTotal;
      amountTax = this.commonHelper.roundAmount(amountTotal - amountUntaxed);
    } else {
      amountUntaxed = lineBase;
      amountTax = this.commonHelper.roundAmount((amountUntaxed * taxPercentage) / 100);
      amountTotal = this.commonHelper.roundAmount(amountUntaxed + amountTax);
    }

    line.patchValue(
      {
        amount_untaxed: amountUntaxed,
        amount_tax: amountTax,
        amount_total: amountTotal,
      },
      { emitEvent: false },
    );
  }

  private createUpdatePayload(invoice: AccountMoveFormData): UpdateAccountMoveRequest | null {
    const formValues = this.editForm.getRawValue();
    const selectedSubscriptionId = Number(formValues.subscription_id);
    const selectedCustomerId = Number(formValues.mobile_user_id);

    if (
      !Number.isFinite(selectedSubscriptionId) ||
      selectedSubscriptionId <= 0 ||
      !Number.isFinite(selectedCustomerId) ||
      selectedCustomerId <= 0
    ) {
      return null;
    }

    const payload: UpdateAccountMoveRequest = {
      id: invoice.id,
    };

    if (selectedSubscriptionId !== Number(invoice.subscription_id)) {
      payload.subscription_id = selectedSubscriptionId;
    }

    if (selectedCustomerId !== Number(invoice.mobile_user_id)) {
      payload.mobile_user_id = selectedCustomerId;
    }

    const invoiceDate = formValues.move_date || this.getToday();
    if (invoiceDate !== (invoice.move_date ?? '')) {
      payload.move_date = invoiceDate;
    }

    const paymentTermId = this.commonHelper.toPositiveNumber(formValues.payment_term_id);
    const existingPaymentTermId = this.commonHelper.toPositiveNumber(invoice.payment_term_id);
    if (paymentTermId !== existingPaymentTermId) {
      payload.payment_term_id = paymentTermId;
    }

    const isTaxIncluded = this.taxIncluded();
    if (isTaxIncluded !== Boolean(invoice.tax_included)) {
      payload.tax_included = isTaxIncluded;
    }

    const updatedLines = this.getEditedLines().map((line) => ({
      product_id: Number(line.product_id),
      quantity: this.toPositiveNumber(line.quantity, 1),
      price: this.commonHelper.toNumber(line.price),
      tax_ids: (line.tax_ids ?? []).map(Number).filter((id) => id > 0),
    }));

    if (this.areLinesChanged(invoice.lines, updatedLines)) {
      payload.lines = updatedLines;
    }

    const updatedPayments = this.getInvoicePayments();
    if (this.arePaymentsChanged(invoice.payments, updatedPayments)) {
      payload.payments = updatedPayments;
    }

    return payload;
  }

  private areLinesChanged(
    originalLines: AccountMoveFormLine[] | null | undefined,
    updatedLines: CreateAccountMoveLine[],
  ): boolean {
    const existingLines = originalLines ?? [];
    if (existingLines.length !== updatedLines.length) return true;

    return updatedLines.some((updatedLine, index) => {
      const existingLine = existingLines[index];
      if (Number(updatedLine.product_id) !== Number(existingLine.product_id)) return true;
      if (Number(updatedLine.quantity) !== Number(existingLine.quantity)) return true;
      if (this.commonHelper.toNumber(updatedLine.price) !== this.commonHelper.toNumber(existingLine.price)) return true;

      const updatedTaxIds = (updatedLine.tax_ids ?? []).map(Number).sort().join(',');
      const existingTaxIds = (existingLine.tax_ids ?? (existingLine.tax_id ? [existingLine.tax_id] : [])).map(Number).sort().join(',');
      return updatedTaxIds !== existingTaxIds;
    });
  }

  private arePaymentsChanged(
    originalPayments: AccountMovePayment[] | null | undefined,
    updatedPayments: CreateAccountMovePayment[],
  ): boolean {
    const existingPayments = (originalPayments ?? []).filter(
      (payment) => Number(payment.payment_id) > 0 && Number(payment.amount) > 0,
    );
    if (existingPayments.length !== updatedPayments.length) return true;

    return updatedPayments.some((updatedPayment, index) => {
      const existingPayment = existingPayments[index];
      return (
        Number(updatedPayment.payment_id) !== Number(existingPayment.payment_id) ||
        this.commonHelper.toNumber(updatedPayment.amount) !== this.commonHelper.toNumber(existingPayment.amount)
      );
    });
  }

  private createEditedInvoice(invoice: AccountMoveFormData): AccountMoveFormData {
    const value = this.editForm.getRawValue();
    const subscriptionId = Number(value.subscription_id);
    const mobileUserId = Number(value.mobile_user_id);
    const lines = this.getEditedLines();
    const amountUntaxed = lines.reduce((total, line) => total + this.commonHelper.toNumber(line.untaxed_amount), 0);
    const amountTax = lines.reduce((total, line) => total + this.commonHelper.toNumber(line.tax_amount), 0);

    const paymentTermId = this.commonHelper.toPositiveNumber(value.payment_term_id);
    return {
      ...invoice,
      subscription_id: subscriptionId,
      subscription_name:
        this.getSelectedOptionLabel(this.subscriptions(), subscriptionId) ?? invoice.subscription_name ?? null,
      mobile_user_id: mobileUserId,
      mobile_user_name: this.selectedSubscriptionDealerName() || invoice.mobile_user_name || null,
      move_date: value.move_date || this.getToday(),
      payment_term_id: paymentTermId,
      payment_term_name:
        this.paymentTerms().find((term) => Number(term.id) === paymentTermId)?.name ??
        invoice.payment_term_name ??
        null,
      tax_included: this.taxIncluded(),
      lines,
      amount_untaxed: this.commonHelper.roundAmount(amountUntaxed),
      amount_tax: this.commonHelper.roundAmount(amountTax),
      amount_total: this.commonHelper.roundAmount(amountUntaxed + amountTax),
      amount_residual: Math.max(0, this.commonHelper.roundAmount(amountUntaxed + amountTax - this.getAppliedPaymentsTotal())),
      payments: this.getInvoicePayments(),
    };
  }

  private getEditedLines(): AccountMoveFormLine[] {
    return this.editLines.getRawValue().filter((line) => this.commonHelper.toPositiveNumber(line.product_id) !== null)
      .map((line) => {
        const productId = Number(line.product_id);
        const taxIds = Array.isArray(line.tax_ids)
          ? (line.tax_ids as CommonDropdownValue[]).map(Number).filter((id) => id > 0)
          : [];

        return {
          product_id: productId,
          product_name:
            this.serviceProducts().find((product) => product.id === productId)?.name ?? line.product_name ?? null,
          quantity: this.toPositiveNumber(line.quantity, 1),
          price: this.commonHelper.toNumber(line.price),
          tax_id: taxIds[0] ?? null,
          tax_ids: taxIds,
          taxes: this.taxes()
            .filter((tax) => taxIds.includes(tax.id))
            .map((tax) => ({ id: tax.id, name: tax.name, percentage: tax.percentage, is_vat: tax.is_vat })),
          untaxed_amount: this.commonHelper.toNumber(line.amount_untaxed),
          tax_amount: this.commonHelper.toNumber(line.amount_tax),
          subtotal: this.commonHelper.toNumber(line.amount_total),
        };
      });
  }

  private loadAvailablePayments(invoice: AccountMoveFormData | null = this.invoice()): void {
    const moveId = Number(invoice?.id);
    const mobileUserId = Number(
      this.isEditing() ? this.editForm.controls.mobile_user_id.value : invoice?.mobile_user_id,
    );
    const requestId = ++this.availablePaymentsRequestId;

    if (!Number.isFinite(moveId) || moveId <= 0 || !Number.isFinite(mobileUserId) || mobileUserId <= 0) {
      this.availablePayments.set([]);
      this.isAvailablePaymentsLoading.set(false);
      this.availablePaymentsLoadFailed.set(false);
      return;
    }

    this.isAvailablePaymentsLoading.set(true);
    this.availablePaymentsLoadFailed.set(false);

    this.customerService.getAvailablePaymentsForInvoice({ move_id: moveId, mobile_user_id: mobileUserId }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (requestId !== this.availablePaymentsRequestId) return;

        this.isAvailablePaymentsLoading.set(false);
        if (response.status === false) {
          this.failAvailablePayments(response.message?.trim() || 'Failed to load available credits');
          return;
        }

        this.availablePayments.set(
          (response.data ?? []).filter(
            (payment) => Number(payment.payment_id) > 0 && Boolean(payment.payment_name?.trim()),
          ),
        );
      },
      error: (error: Error) => {
        if (requestId !== this.availablePaymentsRequestId) return;

        this.isAvailablePaymentsLoading.set(false);
        this.failAvailablePayments(error.message?.trim() || 'Failed to load available credits');
      },
    });
  }

  private loadAvailableBills(invoice: AccountMoveFormData | null = this.invoice()): void {
    const moveId = Number(invoice?.id);
    const requestId = ++this.availableBillsRequestId;

    if (!Number.isFinite(moveId) || moveId <= 0) {
      this.availableBills.set([]);
      this.isAvailableBillsLoading.set(false);
      this.availableBillsLoadFailed.set(false);
      return;
    }

    this.isAvailableBillsLoading.set(true);
    this.availableBillsLoadFailed.set(false);

    this.customerService
      .getAdminInvoiceBillSettlementOptions(moveId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestId !== this.availableBillsRequestId) return;
          this.isAvailableBillsLoading.set(false);
          if (response.status === false) {
            this.availableBills.set([]);
            this.availableBillsLoadFailed.set(true);
            return;
          }

          this.availableBills.set(response.data ?? []);
        },
        error: () => {
          if (requestId !== this.availableBillsRequestId) return;
          this.isAvailableBillsLoading.set(false);
          this.availableBills.set([]);
          this.availableBillsLoadFailed.set(true);
        },
      });
  }

  private getInvoicePayments(): CreateAccountMovePayment[] {
    return Object.entries(this.appliedPaymentAmounts())
      .map(([paymentId, amount]) => ({ payment_id: Number(paymentId), amount: this.commonHelper.roundAmount(this.commonHelper.toNumber(amount)) }))
      .filter((payment) => Number.isFinite(payment.payment_id) && payment.payment_id > 0 && payment.amount > 0);
  }

  private deletePaymentRelation(payment: AccountMovePayment): void {
    const invoice = this.invoice();
    if (!invoice || this.deletingPaymentRelationId() !== null) return;

    const relationId = this.getPaymentRelationId(payment);
    if (relationId === null) {
      this.toastService.error('Payment allocation record ID is unavailable');
      return;
    }

    this.deletingPaymentRelationId.set(relationId);
    this.customerService.deleteAccountMovePaymentRelation(relationId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.deletingPaymentRelationId.set(null);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to delete payment allocation');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Payment allocation deleted successfully');
        this.loadInvoiceForm(invoice.id, invoice);
      },
      error: (error: Error) => {
        this.deletingPaymentRelationId.set(null);
        this.toastService.error(error.message?.trim() || 'Failed to delete payment allocation');
      },
    });
  }

  private getPaymentRelationId(payment: AccountMovePayment): number | null {
    return this.commonHelper.getRecordId(payment.id ?? payment.rec_id ?? payment.payment_relation_id);
  }

  private setAppliedPayments(payments: AccountMovePayment[] | null | undefined): void {
    const paymentAmounts: Record<number, number> = {};

    for (const payment of payments ?? []) {
      const paymentId = Number(payment.payment_id);
      const amount = this.commonHelper.toNumber(payment.amount_allocated ?? payment.amount);
      if (Number.isFinite(paymentId) && paymentId > 0 && amount > 0) paymentAmounts[paymentId] = amount;
    }

    this.appliedPaymentAmounts.set(paymentAmounts);
  }

  private showInvoiceLoadError(message: string): void {
    if (!this.invoice()) this.toastService.error(message);
  }

  private failAvailablePayments(message: string): void {
    this.availablePayments.set([]);
    this.availablePaymentsLoadFailed.set(true);
    this.toastService.error(message);
  }

  private setInvoice(invoice: AccountMoveFormData | null): void {
    this.invoice.set(invoice);
    if (!this.isEditing()) {
      this.taxIncluded.set(Boolean(invoice?.tax_included));
    }
  }

  private unwrapFormData(data: unknown): AccountMoveFormData | null {
    if (!data || typeof data !== 'object') return null;
    const nested = data as { data?: { data?: unknown; id?: number }; id?: number };
    const inner = nested.data && typeof nested.data === 'object' ? nested.data : null;
    if (inner?.id) return inner as AccountMoveFormData;
    if (inner?.data && typeof inner.data === 'object' && 'id' in inner.data) {
      return inner.data as AccountMoveFormData;
    }
    return nested.id ? (nested as AccountMoveFormData) : null;
  }

  private mergeInvoiceForm(data: AccountMoveFormData, fallback: AccountMoveFormData | null): AccountMoveFormData {
    return {
      ...data,
      name: data.name ?? fallback?.name ?? null,
      subscription_id: data.subscription_id ?? fallback?.subscription_id ?? null,
      subscription_name: data.subscription_name ?? fallback?.subscription_name ?? null,
      mobile_user_id: data.mobile_user_id ?? fallback?.mobile_user_id ?? null,
      mobile_user_name: data.mobile_user_name ?? fallback?.mobile_user_name ?? null,
      move_date: data.move_date ?? fallback?.move_date ?? null,
      due_date: data.due_date ?? fallback?.due_date ?? null,
      payment_term_id: data.payment_term_id ?? fallback?.payment_term_id ?? null,
      payment_term_name: data.payment_term_name ?? fallback?.payment_term_name ?? null,
      state: data.state ?? fallback?.state ?? null,
      payment_status: data.payment_status ?? fallback?.payment_status ?? null,
      amount_untaxed: data.amount_untaxed ?? fallback?.amount_untaxed ?? null,
      amount_tax: data.amount_tax ?? fallback?.amount_tax ?? null,
      amount_total: data.amount_total ?? fallback?.amount_total ?? null,
      amount_residual: data.amount_residual ?? fallback?.amount_residual ?? null,
      tax_included: data.tax_included ?? fallback?.tax_included ?? false,
      tax_breakdown: data.tax_breakdown ?? fallback?.tax_breakdown ?? null,
      lines: data.lines ?? fallback?.lines ?? [],
      payments: data.payments ?? fallback?.payments ?? [],
      journal_items: data.journal_items ?? fallback?.journal_items ?? [],
      customer: data.customer ?? fallback?.customer ?? null,
    };
  }

  private fromListItem(invoice: InvoiceListItem): AccountMoveFormData {
    return {
      id: invoice.id,
      name: invoice.name,
      subscription_id: invoice.subscription_id,
      subscription_name: invoice.subscription_name,
      mobile_user_id: invoice.mobile_user_id,
      mobile_user_name: invoice.mobile_user_name,
      move_date: invoice.move_date,
      due_date: invoice.due_date ?? null,
      payment_term_id: invoice.payment_term_id ?? null,
      payment_term_name: invoice.payment_term_name ?? null,
      state: invoice.state,
      payment_status: invoice.payment_status ?? null,
      amount_untaxed: invoice.amount_untaxed,
      amount_tax: invoice.amount_tax,
      amount_total: invoice.amount_total,
      amount_residual: invoice.amount_residual,
      tax_included: invoice.tax_included ?? false,
      tax_breakdown: invoice.tax_breakdown,
      lines: invoice.lines ?? [],
      payments: invoice.payments ?? [],
      journal_items: invoice.journal_items ?? [],
    };
  }

  private getValidOptions<T extends IdName>(
    options: T[] | null | undefined,
  ): T[] {
    if (!Array.isArray(options)) return [];

    return options.filter((option) => Number(option.id) > 0 && Boolean(option.name?.trim()));
  }

  private getSelectedOptionLabel(
    options: readonly IdName[],
    selectedId: number | null,
  ): string | null {
    const id = Number(selectedId);
    if (!Number.isFinite(id) || id <= 0) return null;

    return options.find((option) => Number(option.id) === id)?.name ?? null;
  }

  private getToday(): string {
    return toApiDate(new Date());
  }

  private toPositiveNumber(value: number | string | null | undefined, fallback: number): number {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : fallback;
  }

  private isInvoiceListItem(value: unknown, invoiceId: number): value is InvoiceListItem {
    if (!value || typeof value !== 'object') return false;

    return Number((value as InvoiceListItem).id) === invoiceId;
  }

  private getJournalTotal(items: JournalItem[] | null | undefined, field: 'debit' | 'credit'): number {
    if (!items?.length) return 0;
    return items.reduce((sum, item) => sum + (Number(item[field]) || 0), 0);
  }

  getJournalTotalDebit(items?: JournalItem[] | null): number {
    return this.getJournalTotal(items, 'debit');
  }

  getJournalTotalCredit(items?: JournalItem[] | null): number {
    return this.getJournalTotal(items, 'credit');
  }

  printInvoicePdf(): void {
    const inv = this.invoice();
    if (!inv?.id) {
      this.toastService.error('Invoice details not loaded yet');
      return;
    }

    if (this.isPrintingPdf()) return;
    this.isPrintingPdf.set(true);

    this.customerService
      .printAdminAccountMovePdf(Number(inv.id))
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.isPrintingPdf.set(false);
          printPdfBlobInIframe(blob, 'invoice-print-frame');
        },
        error: async (err: unknown) => {
          this.isPrintingPdf.set(false);
          this.toastService.error(await extractBlobErrorMessage(err, 'Failed to generate invoice PDF'));
        },
      });
  }

  openSendEmailModal(): void {
    const inv = this.invoice();
    if (!inv?.id) {
      this.toastService.error('Invoice details not loaded yet');
      return;
    }

    const modalRef = this.modalService.open(AdminEmailComposeModalComponent, {
      windowClass: 'email-compose-modal-window',
      size: 'xl',
      centered: true,
      backdrop: 'static',
    });

    modalRef.componentInstance.moveId = Number(inv.id);
    modalRef.componentInstance.templateType = 'invoice';
    modalRef.componentInstance.documentNumber = inv.name || `INV-#${inv.id}`;
    modalRef.componentInstance.invoiceData = inv;
    modalRef.componentInstance.partnerId = inv.mobile_user_id ? Number(inv.mobile_user_id) : undefined;
  }
}
