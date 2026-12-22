import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, Validators } from '@angular/forms';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastService } from '../../../../core/services/toast.service';
import { AuthService } from '../../../../core/services/auth.service';
import { ChatService } from '../../../../core/services/chat.service';
import { TaxBreakdownItem } from '../../../../core/models/common.model';
import {
  CommonDropdownOption,
  CommonDropdownValue,
} from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { extractApiErrorMessage, isApiSuccess } from '../../../../core/utils/api-error.util';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import { PaymentAllocationDetailModalComponent, PaymentAllocationModalResult } from '../../../../shared/components/payment-allocation-detail-modal/payment-allocation-detail-modal.component';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { ClientVendorService } from '../../client-vendor.service';
import { ShiftDebitInvoicesTabService } from '../../../operation/components/operation-detail/tabs/shifts-list-tab/shift-view/tabs/shift-debit-invoices-tab/shift-debit-invoices-tab.service';
import { toApiDate } from '../../../../shared/utils/date.util';
import {
  ClientBillFormData,
  ClientBillInvoiceSettlementOption,
  ClientBillLine,
  ClientBillListItem,
  ClientBillPayment,
  UpdateClientBillRequest,
} from '../../client-vendor.model';
import { MakeClientBillPaymentComponent } from '../make-client-bill-payment/make-client-bill-payment.component';
import { SettleClientBillInvoiceComponent } from '../settle-client-bill-invoice/settle-client-bill-invoice.component';
import { RegisterClientBillPaymentComponent } from '../register-client-bill-payment/register-client-bill-payment.component';
import { EmailComposeModalComponent } from '../../../../shared/components/email-compose-modal/email-compose-modal.component';
import { EmailTemplatesService } from '../../../master-data/pages/email-templates/email-templates.service';
import { ENTITY_LINK_ORIGIN_KEY, EntityLinkOrigin, readEntityLinkOrigin } from '../../../../shared/utils/entity-route.util';
import { ClientJournalEntriesService } from '../../../client-accounting/pages/journal-entries/journal-entries.service';
import { JournalEntryDetailData } from '../../../client-accounting/pages/journal-entries/journal-entries.model';

@Component({
  selector: 'app-client-bill-details',
  standalone: false,
  templateUrl: './client-bill-details.component.html',
  styleUrl: './client-bill-details.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientBillDetailsComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);
  private readonly clientVendorService = inject(ClientVendorService);
  private readonly journalEntriesService = inject(ClientJournalEntriesService);
  private readonly debitInvoicesService = inject(ShiftDebitInvoicesTabService);
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly authService = inject(AuthService);
  private readonly chatService = inject(ChatService);
  private readonly emailTemplatesService = inject(EmailTemplatesService);

  readonly canManageBills = this.authService.canManageBills;
  readonly isStationChatActive = this.chatService.isStationChatActive;

  readonly invoice = signal<ClientBillFormData | null>(null);
  readonly isLoading = signal(false);
  readonly isEditing = signal(false);
  readonly taxIncluded = signal(false);
  readonly isSaving = signal(false);
  readonly isConfirming = signal(false);
  readonly isResettingToDraft = signal(false);
  readonly isPrintingPdf = signal(false);
  readonly isVendorsLoading = signal(false);
  readonly vendorsLoadFailed = signal(false);
  readonly isProductsLoading = signal(false);
  readonly isTaxesLoading = signal(false);
  readonly isLineDropdownOpen = signal(false);
  readonly vendors = signal<any[]>([]);
  readonly products = signal<any[]>([]);
  readonly taxes = signal<any[]>([]);
  readonly availablePayments = signal<any[]>([]);
  readonly isAvailablePaymentsLoading = signal(false);
  readonly availablePaymentsLoadFailed = signal(false);
  readonly availableInvoices = signal<ClientBillInvoiceSettlementOption[]>([]);
  readonly isAvailableInvoicesLoading = signal(false);
  readonly availableInvoicesLoadFailed = signal(false);
  readonly appliedPaymentAmounts = signal<Record<number, number>>({});
  readonly unreconcilingNetOff = signal(false);
  readonly deletingPaymentRelationId = signal<number | null>(null);
  readonly activeDetailTab = signal<'items' | 'journal_items'>('items');
  readonly currentRecordId = signal<number | null>(null);
  readonly recordIds = signal<number[]>([]);
  private availablePaymentsRequestId = 0;
  private availableInvoicesRequestId = 0;
  private formRequestId = 0;

  readonly editForm = this.formBuilder.group({
    mobile_user_id: [null as number | null, [Validators.required, Validators.min(1)]],
    move_date: [''],
    lines: this.formBuilder.array([]),
  });

  readonly productDropdownOptions = computed<CommonDropdownOption[]>(() =>
    this.products().map((product) => ({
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

  readonly vendorOptions = computed<CommonDropdownOption[]>(() =>
    this.vendors()
      .filter((vendor) => Number(vendor.id) > 0 && Boolean(vendor.name?.trim()))
      .map((vendor) => ({ id: vendor.id, name: vendor.name!.trim() })),
  );

  readonly selectedVendorLabel = computed(
    () =>
      this.vendorOptions().find(
        (vendor) => Number(vendor.id) === Number(this.editForm.controls.mobile_user_id.value),
      )?.name ??
      this.invoice()?.mobile_user_name ??
      '',
  );

  origin: EntityLinkOrigin | null = null;

  vendorLinkOrigin(): EntityLinkOrigin {
    const bill = this.invoice();
    return {
      label: 'Bills',
      commands: ['/client-vendor/bills'],
      iconSrc: 'assets/customer_invoice.png',
      recordLabel: bill?.name ?? null,
      recordCommands: ['/client-vendor/bills/details', bill?.id ?? ''],
    };
  }

  paymentLinkState(): Record<string, unknown> {
    const bill = this.invoice();
    return {
      billId: bill?.id != null ? String(bill.id) : null,
      billNumber: bill?.name ?? null,
    };
  }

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

    this.recordIds.set(this.readRecordIds(history.state?.recordIds));
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const invoiceId = Number(params.get('id'));
      if (!Number.isFinite(invoiceId) || invoiceId <= 0) return;

      this.currentRecordId.set(invoiceId);
      if (shouldOpenJournalTab) {
        this.activeDetailTab.set('journal_items');
      }
      this.loadBillData(invoiceId);
    });
  }

  canNavigatePrevious(): boolean {
    return !this.isNavigationBlocked() && this.getCurrentRecordIndex() > 0;
  }

  canNavigateNext(): boolean {
    const index = this.getCurrentRecordIndex();
    return !this.isNavigationBlocked() && index >= 0 && index < this.recordIds().length - 1;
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

  private isNavigationBlocked(): boolean {
    return this.isEditing() || this.isSaving() || this.isConfirming() || this.isResettingToDraft();
  }

  private openRecord(billId: number): void {
    if (this.isNavigationBlocked()) return;

    const state: Record<string, unknown> = { recordIds: this.recordIds() };
    if (this.origin) state[ENTITY_LINK_ORIGIN_KEY] = this.origin;

    void this.router.navigate(['/client-vendor', 'bills', 'details', billId], { state });
  }

  private getCurrentRecordIndex(): number {
    const currentId = this.currentRecordId();
    return currentId ? this.recordIds().indexOf(currentId) : -1;
  }

  private readRecordIds(value: unknown): number[] {
    if (!Array.isArray(value)) return [];
    return value.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0);
  }

  private loadBillData(invoiceId: number): void {
    this.availableInvoicesRequestId++;
    this.availableInvoices.set([]);
    this.isAvailableInvoicesLoading.set(false);
    this.availableInvoicesLoadFailed.set(false);
    this.origin = readEntityLinkOrigin(this.router);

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
    }

    const fallback = this.invoice();
    this.loadInvoiceForm(invoiceId, fallback && Number(fallback.id) === invoiceId ? fallback : null);
  }

  backToInvoices(): void {
    if (this.origin) {
      void this.router.navigate(this.origin.commands, { queryParams: this.origin.queryParams });
      return;
    }
    void this.router.navigate(['/client-vendor/bills']);
  }

  backToOriginRecord(): void {
    const origin = this.origin;
    if (!origin?.recordCommands) return;
    void this.router.navigate(origin.recordCommands, { state: origin.recordState });
  }

  get documentLabel(): string {
    return 'Bill';
  }

  get documentPluralLabel(): string {
    return 'Bills';
  }

  isDraft(state: string | null | undefined): boolean {
    return state?.trim().toLowerCase() === 'draft';
  }

  startEditing(): void {
    if (!this.canManageBills()) return;
    const invoice = this.invoice();
    if (!invoice || !this.isDraft(invoice.state) || this.isLoading() || this.isSaving()) return;

    this.taxIncluded.set(Boolean(invoice.tax_included));
    this.editForm.patchValue({
      mobile_user_id: invoice.mobile_user_id ?? null,
      move_date: invoice.move_date ?? this.getToday(),
    });
    this.editLines.clear();
    for (const line of invoice.lines ?? []) {
      this.editLines.push(this.createEditLine(line));
    }

    this.setAppliedPayments(invoice.payments);
    this.activeDetailTab.set('items');
    this.isEditing.set(true);
    this.loadVendors();
    this.loadProducts();
    this.loadTaxes();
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
    if (!this.canManageBills()) return;
    const invoice = this.invoice();
    if (!invoice || !this.isDraft(invoice.state) || this.isConfirming() || this.isSaving()) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = `Confirm ${this.documentLabel}`;
    modalRef.componentInstance.message = `<strong>Important: please review before confirming</strong><br><br>Once a ${this.documentLabel.toLowerCase()} is confirmed, a unique ${this.documentLabel.toLowerCase()} number will be generated and permanently assigned to the ${this.documentLabel.toLowerCase()}. As per Indian Government regulations, ${this.documentLabel.toLowerCase()} numbers must follow a continuous sequence and cannot be skipped.<br><br>The ${this.documentLabel.toLowerCase()} <strong>cannot be deleted or cancelled</strong>, but you may <strong>edit or update its details</strong> if required.<br><br>Please verify all details carefully before confirming.`;
    modalRef.componentInstance.confirmLabel = 'Confirm';
    modalRef.componentInstance.cancelLabel = 'Cancel';
    modalRef.componentInstance.variant = 'warning';
    modalRef.componentInstance.iconName = 'alert-triangle';

    modalRef.result
      .then((confirmed) => confirmed && this.executeConfirmInvoice(invoice))
      .catch(() => { });
  }

  resetToDraft(): void {
    if (!this.canManageBills()) return;
    const invoice = this.invoice();
    if (!invoice || this.isDraft(invoice.state) || this.isResettingToDraft() || this.isSaving() || this.isConfirming()) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = `Reset ${this.documentLabel} to Draft`;
    modalRef.componentInstance.message = `Are you sure you want to reset this ${this.documentLabel.toLowerCase()} to draft?`;
    modalRef.componentInstance.confirmLabel = 'Reset to Draft';
    modalRef.componentInstance.cancelLabel = 'Cancel';
    modalRef.componentInstance.variant = 'warning';
    modalRef.componentInstance.iconName = 'alert-triangle';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) {
          this.executeResetToDraft(invoice);
        }
      })
      .catch(() => { });
  }

  addEditLine(): void {
    this.editLines.push(this.createEditLine());
  }

  removeEditLine(index: number): void {
    if (index >= 0 && index < this.editLines.length) this.editLines.removeAt(index);
  }

  onVendorSelected(value: CommonDropdownValue | null): void {
    const vendorId = Number(value);
    this.editForm.controls.mobile_user_id.setValue(
      Number.isFinite(vendorId) && vendorId > 0 ? vendorId : null,
    );
    this.appliedPaymentAmounts.set({});
    this.loadAvailablePayments();
  }

  onLineProductSelected(index: number, value: CommonDropdownValue | null): void {
    const line = this.editLines.at(index);
    const product = this.products().find((item) => item.id === Number(value));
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

  openRegisterPaymentModal(): void {
    if (!this.canManageBills()) return;
    const invoice = this.invoice();
    if (!invoice || this.isDraft(invoice.state) || this.isPaid(invoice.payment_status, invoice.amount_residual)) return;

    const moveId = Number(invoice.id);
    const mobileUserId = Number(invoice.mobile_user_id);
    if (
      !Number.isFinite(moveId) ||
      moveId <= 0 ||
      !Number.isFinite(mobileUserId) ||
      mobileUserId <= 0
    ) {
      this.toastService.error('Bill vendor is required to register payment');
      return;
    }

    const modalRef = this.modalService.open(RegisterClientBillPaymentComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: false,
    });
    modalRef.componentInstance.moveId = moveId;
    modalRef.componentInstance.mobileUserId = mobileUserId;
    modalRef.componentInstance.mobileUserName = invoice.mobile_user_name?.trim() ?? '';
    modalRef.componentInstance.billName = invoice.name?.trim() || `Bill #${invoice.id}`;
    modalRef.componentInstance.amountDue = this.getInvoiceAmountDue();
    modalRef.closed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.loadInvoiceForm(moveId, this.invoice() ?? invoice);
    });
  }

  openMakePaymentModal(payment: any): void {
    if (!this.canManageBills()) return;
    const invoice = this.invoice();
    if (!invoice || this.isDraft(invoice.state)) return;

    const moveId = Number(invoice?.id);

    const modalRef = this.modalService.open(MakeClientBillPaymentComponent, {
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

  openInvoiceSettlementModal(availableInvoice: ClientBillInvoiceSettlementOption): void {
    if (!this.canManageBills()) return;
    const bill = this.invoice();
    if (!bill || this.isDraft(bill.state)) return;

    const billId = Number(bill.id);
    const modalRef = this.modalService.open(SettleClientBillInvoiceComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: false,
    });
    modalRef.componentInstance.billId = billId;
    modalRef.componentInstance.billAmountDue = this.getInvoiceAmountDue();
    modalRef.componentInstance.invoice = availableInvoice;
    modalRef.closed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.loadInvoiceForm(billId, this.invoice() ?? bill);
    });
  }

  openPaymentAllocationDetail(payment: ClientBillPayment): void {
    const journalEntryId = Number(payment.journal_entry_id);
    if (Number.isFinite(journalEntryId) && journalEntryId > 0) {
      this.loadJournalEntryAllocation(payment, journalEntryId);
      return;
    }

    const modalRef = this.modalService.open(PaymentAllocationDetailModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.payment = payment as any;
    modalRef.componentInstance.invoiceName = this.invoice()?.name;
    modalRef.componentInstance.isDeleting = this.deletingPaymentRelationId() !== null;
    modalRef.componentInstance.canDelete = this.canManageBills();

    modalRef.result
      .then((result: PaymentAllocationModalResult) => {
        if (!result) return;
        if (result.action === 'view' && payment.payment_id) {
          const bill = this.invoice();
          void this.router.navigate(['/client-vendor/payments/details', payment.payment_id], {
            state: {
              billId: this.route.snapshot.paramMap.get('id'),
              billNumber: bill?.name,
            },
          });
        } else if (result.action === 'delete') {
          this.openDeletePaymentRelationConfirm(payment);
        }
      })
      .catch(() => { });
  }

  private loadJournalEntryAllocation(payment: ClientBillPayment, journalEntryId: number): void {
    const billId = this.invoice()?.id;
    this.journalEntriesService
      .getJournalEntryDetails(journalEntryId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (this.invoice()?.id !== billId) return;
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
          modalRef.componentInstance.payment = payment as any;
          modalRef.componentInstance.invoiceName = this.invoice()?.name;
          modalRef.componentInstance.isJournalEntry = true;
          modalRef.componentInstance.canUnreconcileNetOff =
            data.is_netting_off === true &&
            (this.authService.canManageInvoices() || this.authService.canManageBills());
          modalRef.componentInstance.isDeleting = this.unreconcilingNetOff();
          modalRef.componentInstance.journalEntryId = Number(data.journal_entry_id ?? journalEntryId);
          modalRef.componentInstance.journalEntryName = data.journal_entry_name;
          modalRef.componentInstance.journalEntryDate = data.journal_entry_date;
          modalRef.componentInstance.journalEntryAmount = (data.journal_items ?? []).reduce(
            (total, line) => total + this.commonHelper.toNumber(line.debit),
            0,
          );
          modalRef.result
            .then((result: PaymentAllocationModalResult) => {
              if (result?.action === 'unreconcile-net-off' && billId && result.journalEntryId) {
                this.confirmUnreconcileNetOff(billId, result.journalEntryId);
                return;
              }
              if (result?.action !== 'view-journal-entry' || !result.journalEntryId) return;
              const bill = this.invoice();
              const origin: EntityLinkOrigin = {
                label: 'Bills',
                commands: ['/client-vendor', 'bills', 'details', bill?.id ?? this.route.snapshot.paramMap.get('id') ?? ''],
                iconSrc: 'assets/vendors.png',
                recordLabel: bill?.name,
              };
              void this.router.navigate(['/client-accounting', 'journal-entries', 'details', result.journalEntryId], {
                state: { type: 'vendor', [ENTITY_LINK_ORIGIN_KEY]: origin },
              });
            })
            .catch(() => { });
        },
        error: (error: Error) => {
          this.toastService.error(error.message?.trim() || 'Failed to load journal entry details');
        },
      });
  }

  private confirmUnreconcileNetOff(billId: number, journalEntryId: number): void {
    if (this.invoice()?.id !== billId || this.unreconcilingNetOff() ||
        !(this.authService.canManageInvoices() || this.authService.canManageBills())) return;

    const confirmation = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    confirmation.componentInstance.title = 'Are you sure you want to unreconcile this Netting-off?';
    confirmation.componentInstance.message = '';
    confirmation.componentInstance.confirmLabel = 'Unreconcile';
    confirmation.componentInstance.variant = 'destructive';
    void confirmation.result.then((confirmed) => {
      if (confirmed) this.unreconcileNetOff(billId, journalEntryId);
    }, () => {});
  }

  private unreconcileNetOff(billId: number, journalEntryId: number): void {
    if (this.invoice()?.id !== billId || this.unreconcilingNetOff()) return;
    const fallback = 'Netting-off settlement could not be unreconciled.';
    this.unreconcilingNetOff.set(true);
    this.journalEntriesService.unreconcileNetOff(billId, journalEntryId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.unreconcilingNetOff.set(false);
          if (!isApiSuccess(response)) {
            this.toastService.error(response?.message || fallback);
            return;
          }
          this.toastService.success(response.message || 'Netting-off settlement unreconciled successfully.');
          const invoice = this.invoice();
          if (invoice?.id === billId) this.loadInvoiceForm(billId, invoice);
        },
        error: (error: unknown) => {
          this.unreconcilingNetOff.set(false);
          this.toastService.error(extractApiErrorMessage(error, fallback));
        },
      });
  }

  openDeletePaymentRelationConfirm(payment: ClientBillPayment): void {
    if (!this.canManageBills()) return;
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Delete Payment Allocation?';
    modalRef.componentInstance.message =
      'Are you sure you want to remove this payment allocation? This action cannot be undone.';
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.result
      .then((confirmed) => confirmed && this.deletePaymentRelation(payment))
      .catch(() => { });
  }

  getAppliedPaymentsTotal(): number {
    return this.commonHelper.roundAmount(
      Object.values(this.appliedPaymentAmounts()).reduce(
        (total, amount) => total + this.commonHelper.toNumber(amount),
        0,
      ),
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
    return this.isEditing()
      ? this.commonHelper.roundAmount(this.getEditLinesTotal('amount_total'))
      : this.commonHelper.toNumber(this.invoice()?.amount_total);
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
    return list.filter((t) => t && Number(t.id) > 0 && Boolean(String(t.name || '').trim()));
  }

  getInvoiceTaxes(): number {
    return this.isEditing()
      ? this.commonHelper.roundAmount(this.getEditLinesTotal('amount_tax'))
      : this.commonHelper.toNumber(this.invoice()?.amount_tax);
  }

  getInvoiceAmountDue(): number {
    const residualAmount = this.invoice()?.amount_residual;
    if (!this.isEditing() && residualAmount !== null && residualAmount !== undefined) {
      return Math.max(0, this.commonHelper.toNumber(residualAmount));
    }
    return Math.max(
      0,
      this.commonHelper.roundAmount(this.getInvoiceTotal() - this.getInvoicePaidAmount()),
    );
  }

  retryLoadAvailablePayments(): void {
    this.loadAvailablePayments();
  }

  retryLoadAvailableInvoices(): void {
    this.loadAvailableInvoices();
  }

  retryLoadVendors(): void {
    this.loadVendors();
  }

  saveInlineEdit(): void {
    const invoice = this.invoice();
    if (!invoice || this.isSaving() || !this.canManageBills()) return;

    if (this.editForm.controls.mobile_user_id.invalid) {
      this.editForm.controls.mobile_user_id.markAsTouched();
      this.toastService.error('Select a vendor before saving');
      return;
    }

    const payload = this.createUpdatePayload(invoice);
    if (!payload) {
      this.toastService.error(`${this.documentLabel} details are incomplete`);
      return;
    }

    this.isSaving.set(true);
    this.debitInvoicesService
      .updateClientAccountMove(payload as any)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSaving.set(false);
          if (response.status === false) {
            this.toastService.error(
              response.message?.trim() || `Failed to update ${this.documentLabel.toLowerCase()}`,
            );
            return;
          }

          const updatedInvoice = this.createEditedInvoice(invoice);
          this.setInvoice(updatedInvoice);
          this.isEditing.set(false);
          this.isLineDropdownOpen.set(false);
          this.toastService.success(
            response.message?.trim() || `${this.documentLabel} updated successfully`,
          );
          this.loadInvoiceForm(updatedInvoice.id, updatedInvoice);
        },
        error: (error: Error) => {
          this.isSaving.set(false);
          this.toastService.error(
            error.message?.trim() || `Failed to update ${this.documentLabel.toLowerCase()}`,
          );
        },
      });
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount);
  }

  private getJournalTotal(field: 'debit' | 'credit'): number {
    return (this.invoice()?.journal_items ?? []).reduce(
      (sum, item) => sum + (this.commonHelper.toNumber(item[field]) || 0),
      0,
    );
  }

  getJournalTotalDebit(): number {
    return this.getJournalTotal('debit');
  }

  getJournalTotalCredit(): number {
    return this.getJournalTotal('credit');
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

  getProductName(line: ClientBillLine): string {
    return line.product_name?.trim() || (line.product_id ? `Product #${line.product_id}` : '-');
  }

  getLineTaxes(line: ClientBillLine): Array<{ id: number; name: string; percentage?: number | null }> {
    if (Array.isArray(line.taxes) && line.taxes.length) return line.taxes;
    const taxIds = line.tax_ids?.length ? line.tax_ids : line.tax_id ? [line.tax_id] : [];
    return taxIds.map((id) => ({ id, name: `Tax #${id}` }));
  }

  getLineUntaxedAmount(line: ClientBillLine): number | null {
    const providedAmount = line.untaxed_amount ?? line.amount_untaxed;
    if (providedAmount !== null && providedAmount !== undefined) return providedAmount;
    const quantity = Number(line.quantity);
    const price = Number(line.price);
    const safeQuantity = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
    return Number.isFinite(price) ? safeQuantity * price : null;
  }

  getLineTaxAmount(line: ClientBillLine): number | null {
    return line.tax_amount ?? line.amount_tax ?? null;
  }

  getLineTotalAmount(line: ClientBillLine): number | null {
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

  private onBillActionSuccess(updatedInvoice: ClientBillFormData, message: string): void {
    this.setInvoice(updatedInvoice);
    this.toastService.success(message);
    this.loadInvoiceForm(updatedInvoice.id, updatedInvoice);
  }

  private executeConfirmInvoice(invoice: ClientBillFormData): void {
    this.isConfirming.set(true);
    this.debitInvoicesService
      .confirmClientAccountMove({ move_id: invoice.id, id: invoice.id })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isConfirming.set(false);
          if (response.status === false) {
            this.toastService.error(
              response.message?.trim() || `Failed to confirm ${this.documentLabel.toLowerCase()}`,
            );
            return;
          }

          const confirmedInvoice = { ...invoice, state: 'posted' };
          this.onBillActionSuccess(
            confirmedInvoice,
            response.message?.trim() || `${this.documentLabel} confirmed successfully`,
          );
        },
        error: (error: Error) => {
          this.isConfirming.set(false);
          this.toastService.error(
            error.message?.trim() || `Failed to confirm ${this.documentLabel.toLowerCase()}`,
          );
        },
      });
  }

  private executeResetToDraft(invoice: ClientBillFormData): void {
    this.isResettingToDraft.set(true);
    this.debitInvoicesService
      .resetClientAccountMoveToDraft({ id: invoice.id })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isResettingToDraft.set(false);
          if (response.status === false) {
            this.toastService.error(
              response.message?.trim() || `Failed to reset ${this.documentLabel.toLowerCase()} to draft`,
            );
            return;
          }

          const draftInvoice: ClientBillFormData = { ...invoice, state: 'draft' };
          this.onBillActionSuccess(
            draftInvoice,
            response.message?.trim() || `${this.documentLabel} reset to draft successfully`,
          );
        },
        error: (error: any) => {
          this.isResettingToDraft.set(false);
          this.toastService.error(
            error?.error?.message || error?.message || `Failed to reset ${this.documentLabel.toLowerCase()} to draft`,
          );
        },
      });
  }

  private notifyLoadBillError(message?: string): void {
    if (!this.invoice()) {
      this.toastService.error(
        message?.trim() || `Failed to load ${this.documentLabel.toLowerCase()} details`,
      );
    }
  }

  private loadInvoiceForm(invoiceId: number, fallback: ClientBillFormData | null): void {
    const requestId = ++this.formRequestId;
    this.isLoading.set(true);
    this.debitInvoicesService
      .getClientAccountMoveForm(invoiceId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestId !== this.formRequestId) return;
          this.isLoading.set(false);
          const rawData = response.data?.data ?? response.data;
          if (response.status === false || !rawData) {
            this.notifyLoadBillError(response.message);
            return;
          }

          const invoice = this.mergeInvoiceForm(rawData as any, fallback);
          this.setInvoice(invoice);
          this.setAppliedPayments(invoice.payments);
          this.loadAvailablePayments(invoice);
          this.loadAvailableInvoices(invoice);
        },
        error: (error: Error) => {
          if (requestId !== this.formRequestId) return;
          this.isLoading.set(false);
          this.notifyLoadBillError(error.message);
        },
      });
  }

  private loadVendors(): void {
    this.isVendorsLoading.set(true);
    this.vendorsLoadFailed.set(false);
    this.clientVendorService
      .getVendorDropdownList()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isVendorsLoading.set(false);
          if (response.status === false) {
            this.vendorsLoadFailed.set(true);
            return;
          }
          this.vendors.set(Array.isArray(response.data) ? response.data : []);
        },
        error: () => {
          this.isVendorsLoading.set(false);
          this.vendorsLoadFailed.set(true);
        },
      });
  }

  private loadProducts(): void {
    this.isProductsLoading.set(true);
    this.debitInvoicesService
      .getClientInvoiceProducts('bill')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isProductsLoading.set(false);
          if (response.status === false) return;
          this.products.set(
            (response.data ?? []).filter(
              (p: any) => Number(p.id) > 0 && Boolean(p.name?.trim()),
            ),
          );
        },
        error: () => {
          this.isProductsLoading.set(false);
        },
      });
  }

  private loadTaxes(): void {
    this.isTaxesLoading.set(true);
    this.debitInvoicesService
      .getClientTaxDropdownList('bills')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isTaxesLoading.set(false);
          if (response.status === false) return;
          this.taxes.set(
            (response.data ?? []).filter(
              (t: any) => Number(t.id) > 0 && Boolean(t.name?.trim()),
            ),
          );
          for (let index = 0; index < this.editLines.length; index += 1) {
            this.recalculateEditLine(index);
          }
        },
        error: () => {
          this.isTaxesLoading.set(false);
        },
      });
  }

  private createEditLine(line?: ClientBillLine) {
    const quantity = this.toPositiveNumber(line?.quantity, 1);
    const price = this.commonHelper.toNumber(line?.price);
    const taxIds =
      line?.tax_ids ?? line?.taxes?.map((tax) => tax.id) ?? (line?.tax_id ? [line.tax_id] : []);
    const amountUntaxed = this.commonHelper.toNumber(
      line?.untaxed_amount ?? line?.amount_untaxed ?? price,
    );
    const amountTax = this.commonHelper.toNumber(line?.tax_amount ?? line?.amount_tax);

    return this.formBuilder.group({
      product_id: [line?.product_id ?? null],
      product_name: [
        line?.product_name ??
        this.getProductName(line ?? { product_id: null, quantity: null, price: null }),
      ],
      quantity: [quantity],
      price: [price, [Validators.min(0)]],
      tax_ids: [taxIds],
      amount_untaxed: [amountUntaxed],
      amount_tax: [amountTax],
      amount_total: [
        this.commonHelper.toNumber(
          line?.subtotal ?? line?.amount_total ?? amountUntaxed + amountTax,
        ),
      ],
    });
  }

  private recalculateEditLine(index: number): void {
    const line = this.editLines.at(index);
    if (!line) return;

    const amounts = this.commonHelper.calculateLineAmounts({
      quantity: this.commonHelper.toNumber(line.get('quantity')?.value),
      price: this.commonHelper.toNumber(line.get('price')?.value),
      taxIds: (line.get('tax_ids')?.value ?? []).map(Number),
      taxes: this.taxes(),
      isTaxIncluded: this.taxIncluded(),
    });

    line.patchValue(amounts, { emitEvent: false });
  }

  private createUpdatePayload(invoice: ClientBillFormData): UpdateClientBillRequest | null {
    const value = this.editForm.getRawValue();
    const mobileUserId = Number(value.mobile_user_id);
    const name = invoice.name?.trim() ?? '';

    if (!Number.isFinite(mobileUserId) || mobileUserId <= 0 || !name) {
      return null;
    }

    return {
      id: invoice.id,
      name,
      mobile_user_id: mobileUserId,
      move_date: value.move_date || this.getToday(),
      tax_included: this.taxIncluded(),
      lines: this.getEditedLines().map((line) => ({
        product_id: Number(line.product_id),
        quantity: this.toPositiveNumber(line.quantity, 1),
        price: this.commonHelper.toNumber(line.price),
        tax_ids: line.tax_ids?.length ? line.tax_ids : null,
      })),
      state: invoice.state?.trim() || 'draft',
      type: 'Bill',
      shift_id: null,
    };
  }

  private createEditedInvoice(invoice: ClientBillFormData): ClientBillFormData {
    const value = this.editForm.getRawValue();
    const mobileUserId = Number(value.mobile_user_id);
    const lines = this.getEditedLines();
    const amountUntaxed = lines.reduce(
      (total, line) => total + this.commonHelper.toNumber(line.untaxed_amount),
      0,
    );
    const amountTax = lines.reduce(
      (total, line) => total + this.commonHelper.toNumber(line.tax_amount),
      0,
    );

    return {
      ...invoice,
      mobile_user_id: mobileUserId,
      mobile_user_name: this.selectedVendorLabel() || invoice.mobile_user_name || null,
      move_date: value.move_date || this.getToday(),
      tax_included: this.taxIncluded(),
      lines,
      amount_untaxed: this.commonHelper.roundAmount(amountUntaxed),
      amount_tax: this.commonHelper.roundAmount(amountTax),
      amount_total: this.commonHelper.roundAmount(amountUntaxed + amountTax),
      amount_residual: Math.max(
        0,
        this.commonHelper.roundAmount(
          amountUntaxed + amountTax - this.getAppliedPaymentsTotal(),
        ),
      ),
    };
  }

  private getEditedLines(): ClientBillLine[] {
    return this.editLines
      .getRawValue()
      .filter((line) => this.commonHelper.toPositiveNumber(line.product_id) !== null)
      .map((line) => {
        const productId = Number(line.product_id);
        const taxIds = Array.isArray(line.tax_ids)
          ? (line.tax_ids as CommonDropdownValue[]).map(Number).filter((id) => id > 0)
          : [];

        return {
          product_id: productId,
          product_name:
            this.products().find((product) => product.id === productId)?.name ??
            line.product_name ??
            null,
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

  private loadAvailablePayments(invoice: ClientBillFormData | null = this.invoice()): void {
    const moveId = Number(invoice?.id);
    const mobileUserId = Number(
      this.isEditing() ? this.editForm.controls.mobile_user_id.value : invoice?.mobile_user_id,
    );
    const requestId = ++this.availablePaymentsRequestId;

    if (
      !Number.isFinite(moveId) ||
      moveId <= 0 ||
      !Number.isFinite(mobileUserId) ||
      mobileUserId <= 0
    ) {
      this.availablePayments.set([]);
      this.isAvailablePaymentsLoading.set(false);
      this.availablePaymentsLoadFailed.set(false);
      return;
    }

    this.isAvailablePaymentsLoading.set(true);
    this.availablePaymentsLoadFailed.set(false);

    this.debitInvoicesService
      .getClientAvailablePaymentsForInvoice({
        move_id: moveId,
        mobile_user_id: mobileUserId,
        type: 'Bill',
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestId !== this.availablePaymentsRequestId) return;
          this.isAvailablePaymentsLoading.set(false);
          if (response.status === false) {
            this.availablePayments.set([]);
            this.availablePaymentsLoadFailed.set(true);
            return;
          }

          this.availablePayments.set(
            (response.data ?? []).filter(
              (payment: any) =>
                Number(payment.payment_id ?? payment.id) > 0 &&
                Boolean((payment.payment_name ?? payment.name)?.trim()),
            ),
          );
        },
        error: () => {
          if (requestId !== this.availablePaymentsRequestId) return;
          this.isAvailablePaymentsLoading.set(false);
          this.availablePayments.set([]);
          this.availablePaymentsLoadFailed.set(true);
        },
      });
  }

  private loadAvailableInvoices(invoice: ClientBillFormData | null = this.invoice()): void {
    const moveId = Number(invoice?.id);
    const requestId = ++this.availableInvoicesRequestId;

    if (!Number.isFinite(moveId) || moveId <= 0) {
      this.availableInvoices.set([]);
      this.isAvailableInvoicesLoading.set(false);
      this.availableInvoicesLoadFailed.set(false);
      return;
    }

    this.isAvailableInvoicesLoading.set(true);
    this.availableInvoicesLoadFailed.set(false);

    this.clientVendorService
      .getClientInvoiceBillSettlementOptions(moveId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestId !== this.availableInvoicesRequestId) return;
          this.isAvailableInvoicesLoading.set(false);
          if (response.status === false) {
            this.availableInvoices.set([]);
            this.availableInvoicesLoadFailed.set(true);
            return;
          }

          this.availableInvoices.set(response.data ?? []);
        },
        error: () => {
          if (requestId !== this.availableInvoicesRequestId) return;
          this.isAvailableInvoicesLoading.set(false);
          this.availableInvoices.set([]);
          this.availableInvoicesLoadFailed.set(true);
        },
      });
  }

  private deletePaymentRelation(payment: ClientBillPayment): void {
    const invoice = this.invoice();
    if (!invoice || this.deletingPaymentRelationId() !== null) return;

    const relationId = this.getPaymentRelationId(payment);
    if (relationId === null) {
      this.toastService.error('Payment allocation record ID is unavailable');
      return;
    }

    this.deletingPaymentRelationId.set(relationId);
    this.debitInvoicesService
      .deleteClientAccountMovePaymentRel(relationId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.deletingPaymentRelationId.set(null);
          if (response.status === false) {
            this.toastService.error(
              response.message?.trim() || 'Failed to delete payment allocation',
            );
            return;
          }

          this.toastService.success(
            response.message?.trim() || 'Payment allocation deleted successfully',
          );
          this.loadInvoiceForm(invoice.id, invoice);
        },
        error: (error: Error) => {
          this.deletingPaymentRelationId.set(null);
          this.toastService.error(error.message?.trim() || 'Failed to delete payment allocation');
        },
      });
  }

  private getPaymentRelationId(payment: ClientBillPayment): number | null {
    return this.commonHelper.getRecordId(payment.id ?? payment.rec_id ?? payment.payment_relation_id);
  }

  private setAppliedPayments(payments: ClientBillPayment[] | null | undefined): void {
    const paymentAmounts: Record<number, number> = {};
    for (const payment of payments ?? []) {
      const paymentId = Number(payment.payment_id ?? payment.id);
      const amount = this.commonHelper.toNumber(payment.amount_allocated ?? payment.amount);
      if (Number.isFinite(paymentId) && paymentId > 0 && amount > 0) {
        paymentAmounts[paymentId] = amount;
      }
    }
    this.appliedPaymentAmounts.set(paymentAmounts);
  }

  private setInvoice(invoice: ClientBillFormData | null): void {
    this.invoice.set(invoice);
    if (!this.isEditing()) {
      this.taxIncluded.set(Boolean(invoice?.tax_included));
    }
  }

  private mergeInvoiceForm(
    data: ClientBillFormData,
    fallback: ClientBillFormData | null,
  ): ClientBillFormData {
    return {
      ...data,
      name: data.name ?? fallback?.name ?? null,
      mobile_user_id: data.mobile_user_id ?? fallback?.mobile_user_id ?? null,
      mobile_user_name: data.mobile_user_name ?? fallback?.mobile_user_name ?? null,
      move_date: data.move_date ?? fallback?.move_date ?? null,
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
      reporting_company_name: data.reporting_company_name ?? fallback?.reporting_company_name ?? null,
      reporting_gst_number: data.reporting_gst_number ?? fallback?.reporting_gst_number ?? null,
      reporting_vat_number: data.reporting_vat_number ?? fallback?.reporting_vat_number ?? null,
      reporting_cin_number: data.reporting_cin_number ?? fallback?.reporting_cin_number ?? null,
      reporting_theme_color: data.reporting_theme_color ?? fallback?.reporting_theme_color ?? null,
      reporting_logo_url: data.reporting_logo_url ?? fallback?.reporting_logo_url ?? null,
      reporting_street: data.reporting_street ?? fallback?.reporting_street ?? null,
      reporting_city_name: data.reporting_city_name ?? fallback?.reporting_city_name ?? null,
      reporting_state_name: data.reporting_state_name ?? fallback?.reporting_state_name ?? null,
      reporting_pincode: data.reporting_pincode ?? fallback?.reporting_pincode ?? null,
      reporting_country_name: data.reporting_country_name ?? fallback?.reporting_country_name ?? null,
      customer_street: data.customer_street ?? fallback?.customer_street ?? null,
      customer_city_name: data.customer_city_name ?? fallback?.customer_city_name ?? null,
      customer_state_name: data.customer_state_name ?? fallback?.customer_state_name ?? null,
      customer_country_name: data.customer_country_name ?? fallback?.customer_country_name ?? null,
      invoice_date_due: data.invoice_date_due ?? fallback?.invoice_date_due ?? null,
    };
  }

  private fromListItem(invoice: ClientBillListItem): ClientBillFormData {
    return {
      id: invoice.id,
      name: invoice.name,
      mobile_user_id: invoice.mobile_user_id,
      mobile_user_name: invoice.mobile_user_name,
      move_date: invoice.move_date,
      state: invoice.state,
      payment_status: invoice.payment_status ?? null,
      amount_untaxed: invoice.amount_untaxed,
      amount_tax: invoice.amount_tax,
      amount_total: invoice.amount_total,
      amount_residual: invoice.amount_residual,
      paid_amount: invoice.paid_amount,
      tax_included: invoice.tax_included ?? false,
      tax_breakdown: invoice.tax_breakdown,
      lines: invoice.lines,
      payments: invoice.payments,
      journal_items: invoice.journal_items ?? [],
      reporting_company_name: invoice.reporting_company_name,
      reporting_gst_number: invoice.reporting_gst_number,
      reporting_vat_number: invoice.reporting_vat_number,
      reporting_cin_number: invoice.reporting_cin_number,
      reporting_theme_color: invoice.reporting_theme_color,
      reporting_logo_url: invoice.reporting_logo_url,
      reporting_street: invoice.reporting_street,
      reporting_city_name: invoice.reporting_city_name,
      reporting_state_name: invoice.reporting_state_name,
      reporting_pincode: invoice.reporting_pincode,
      reporting_country_name: invoice.reporting_country_name,
      customer_street: invoice.customer_street,
      customer_city_name: invoice.customer_city_name,
      customer_state_name: invoice.customer_state_name,
      customer_country_name: invoice.customer_country_name,
      invoice_date_due: invoice.invoice_date_due,
    };
  }

  private isInvoiceListItem(value: unknown, invoiceId: number): value is ClientBillListItem {
    return (
      Boolean(value) &&
      typeof value === 'object' &&
      Number((value as ClientBillListItem).id) === invoiceId
    );
  }

  private toPositiveNumber(value: unknown, fallback: number): number {
    const num = Number(value);
    return Number.isFinite(num) && num > 0 ? num : fallback;
  }

  private getToday(): string {
    return toApiDate(new Date());
  }

  openSendEmailModal(): void {
    this.openComposeModal('email');
  }

  openSendMessageModal(): void {
    this.openComposeModal('message');
  }

  private openComposeModal(mode: 'email' | 'message'): void {
    const bill = this.invoice();
    if (!bill?.id) {
      this.toastService.error('Bill details not loaded yet');
      return;
    }

    const modalRef = this.modalService.open(EmailComposeModalComponent, {
      windowClass: 'email-compose-modal-window',
      size: 'xl',
      centered: true,
      backdrop: 'static',
    });

    modalRef.componentInstance.composeMode = mode;
    modalRef.componentInstance.moveId = Number(bill.id);
    modalRef.componentInstance.templateType = 'bill';
    modalRef.componentInstance.documentNumber = bill.name || `BILL-#${bill.id}`;
    modalRef.componentInstance.documentHtml = this.buildBillPrintHtml(bill);
    modalRef.componentInstance.invoiceData = bill;
    modalRef.componentInstance.partnerId = bill.mobile_user_id ? Number(bill.mobile_user_id) : undefined;
    modalRef.componentInstance.partnerName = bill.mobile_user_name || '';
  }

  printBillPdf(): void {
    const bill = this.invoice();
    if (!bill?.id) {
      this.toastService.error('Bill details not loaded yet');
      return;
    }

    if (this.isPrintingPdf()) return;
    this.isPrintingPdf.set(true);

    this.emailTemplatesService
      .printAccountMovePdf(Number(bill.id))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.isPrintingPdf.set(false);
          const blobUrl = URL.createObjectURL(blob);

          let iframe = document.getElementById('bill-print-frame') as HTMLIFrameElement;
          if (iframe) {
            iframe.remove();
          }

          iframe = document.createElement('iframe');
          iframe.id = 'bill-print-frame';
          iframe.style.position = 'fixed';
          iframe.style.right = '0';
          iframe.style.bottom = '0';
          iframe.style.width = '0';
          iframe.style.height = '0';
          iframe.style.border = '0';
          iframe.style.zIndex = '-9999';
          iframe.src = blobUrl;
          document.body.appendChild(iframe);

          iframe.onload = () => {
            setTimeout(() => {
              try {
                iframe.contentWindow?.focus();
                iframe.contentWindow?.print();
              } catch {
                window.open(blobUrl, '_blank');
              }
            }, 300);
          };
        },
        error: async (err: any) => {
          this.isPrintingPdf.set(false);
          let message = 'Failed to generate bill PDF';
          if (err?.error instanceof Blob) {
            try {
              const text = await err.error.text();
              const json = JSON.parse(text);
              if (json?.message) message = json.message;
            } catch {
              // fallback
            }
          } else if (err?.error?.message) {
            message = err.error.message;
          } else if (err?.message) {
            message = err.message;
          }
          this.toastService.error(message);
        },
      });
  }

  private buildBillPrintHtml(bill: ClientBillFormData): string {
    const stationName = this.authService.currentUser()?.stationName || 'Fuel Station ERP';
    const profile = this.authService.currentUser()?.profile;

    const companyName = bill.reporting_company_name?.trim() || stationName;
    const themeColor = (bill.reporting_theme_color && /^#[0-9A-Fa-f]{6}$/.test(bill.reporting_theme_color.trim()))
      ? bill.reporting_theme_color.trim()
      : '#063bea';
    const logoUrl = bill.reporting_logo_url?.trim() || null;

    const companyStreet = bill.reporting_street?.trim() || profile?.street?.trim() || '';
    const companyCityState = [
      bill.reporting_city_name?.trim() || profile?.city_name?.trim(),
      bill.reporting_state_name?.trim() || profile?.state_name?.trim(),
      bill.reporting_pincode?.trim(),
    ].filter(Boolean).join(', ');
    const companyCountry = bill.reporting_country_name?.trim() || profile?.country_name?.trim() || '';

    const companyLines = [
      companyName,
      companyStreet,
      companyCityState,
      companyCountry,
    ].filter(Boolean);

    const billNumber = bill.name || `BILL-${bill.id}`;
    const billDate = bill.move_date || this.getToday();
    const dueDate = bill.invoice_date_due || billDate;

    const titleText = `Bill ${billNumber}`;
    const approxTitleWidth = Math.round(titleText.length * 12.8);
    const textStartX = Math.max(380, 800 - 57 - approxTitleWidth);
    const curveEndX = textStartX - 18;
    const curveStartX = curveEndX - 48;
    const inflectionX = Math.round((curveStartX + curveEndX) / 2);
    const headerPathD = `M 0 0 L 800 0 L 800 102 L ${curveEndX} 102 C ${inflectionX} 102 ${inflectionX} 148 ${curveStartX} 148 L 0 148 Z`;

    const vendorLines = [
      bill.mobile_user_name?.trim() || 'Vendor',
      bill.customer_street?.trim(),
      [bill.customer_city_name?.trim(), bill.customer_state_name?.trim()].filter(Boolean).join(', '),
      bill.customer_country_name?.trim(),
    ].filter(Boolean);

    const lines = bill.lines || [];
    const taxBreakdown = bill.tax_breakdown || [];

    const fmt = (val: number | string | null | undefined): string =>
      Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const amountUntaxed = fmt(bill.amount_untaxed);
    const amountTax = fmt(bill.amount_tax);
    const amountTotal = fmt(bill.amount_total);

    const hexToRgba = (hex: string, alpha: number): string => {
      const clean = hex.replace('#', '').trim();
      if (clean.length === 6) {
        const r = parseInt(clean.substring(0, 2), 16);
        const g = parseInt(clean.substring(2, 4), 16);
        const b = parseInt(clean.substring(4, 6), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }
      return `rgba(9, 78, 144, ${alpha})`;
    };

    const headerBgColor = hexToRgba(themeColor, 0.08);

    const linesHtml = lines
      .map((line) => {
        const prodName = line.product_name || 'Product / Fuel';
        const qty = fmt(line.quantity);
        const price = fmt(line.price);
        const lineTaxes = this.getLineTaxes(line);
        const taxNames = lineTaxes.length > 0
          ? lineTaxes
              .map((t) => {
                let name = (t.name || '').trim();
                if (!name) return t.percentage != null ? `${t.percentage}%` : '';
                name = name.replace(/^([a-zA-Z]+)/, (m) => m.toUpperCase());
                if (t.percentage != null && !name.includes('%')) {
                  name = `${name} ${t.percentage}%`;
                }
                return name;
              })
              .filter(Boolean)
              .join(', ')
          : '';
        const subtotal = fmt(line.subtotal || (line as any).amount_total || 0);

        return `
          <tr>
            <td style="padding: 12px 10px; vertical-align: top; color: #0f172a; font-size: 12.5px;">${prodName}</td>
            <td style="padding: 12px 10px; vertical-align: top; text-align: right; color: #0f172a; font-size: 12.5px;">${qty}</td>
            <td style="padding: 12px 10px; vertical-align: top; text-align: right; color: #0f172a; font-size: 12.5px;">${price}</td>
            <td style="padding: 12px 10px; vertical-align: top; text-align: right; color: #475569; font-size: 11.5px; white-space: nowrap;">${taxNames}</td>
            <td style="padding: 12px 10px; vertical-align: top; text-align: right; color: #0f172a; font-size: 12.5px;">₹ ${subtotal}</td>
          </tr>
        `;
      })
      .join('');

    const taxBreakdownHtml = taxBreakdown.length > 0
      ? taxBreakdown.map((tb) => {
          let taxName = (tb.name || 'Tax').trim();
          taxName = taxName.replace(/^([a-zA-Z]+)/, (m) => m.toUpperCase());
          if (tb.percentage != null && !taxName.includes('%')) {
            taxName = `${taxName} ${tb.percentage}%`;
          }
          const amt = fmt(tb.amount);
          return `
            <div class="odoo-total-row">
              <span>${taxName}</span>
              <span>₹ ${amt}</span>
            </div>
          `;
        }).join('')
      : `
        <div class="odoo-total-row">
          <span>Taxes</span>
          <span>₹ ${amountTax}</span>
        </div>
      `;

    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title></title>
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          @page {
            size: A4 portrait;
            margin: 0;
          }
          html, body {
            width: 100%;
            height: 100%;
            margin: 0;
            padding: 0;
            background: #ffffff;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            color: #0f172a;
            font-size: 13px;
            line-height: 1.45;
          }
          body > :not(.odoo-invoice-document) {
            display: none !important;
          }
          .odoo-invoice-document {
            width: 100%;
            max-width: 210mm;
            min-height: 297mm;
            margin: 0 auto;
            padding: 0;
            background: #ffffff;
            position: relative;
            box-sizing: border-box;
          }
          .header-container {
            position: relative;
            width: 100%;
            height: 148px;
            overflow: hidden;
          }
          .header-bg-svg {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 148px;
            z-index: 1;
            display: block;
          }
          .header-content {
            position: relative;
            z-index: 2;
            padding: 0 15mm;
            height: 100%;
            box-sizing: border-box;
          }
          .header-top-row {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 20px;
            height: 100%;
          }
          .company-logo-box {
            max-width: 45%;
            height: 100%;
            display: flex;
            align-items: center;
          }
          .company-logo {
            max-height: 84px;
            max-width: 200px;
            object-fit: contain;
            display: block;
          }
          .company-details-right {
            text-align: right;
            max-width: 50%;
            padding-top: 18px;
          }
          .company-name {
            font-size: 13px;
            font-weight: 400;
            color: #0f172a;
            line-height: 1.4;
            margin-bottom: 2px;
          }
          .company-address-line {
            font-size: 12.5px;
            color: #475569;
            line-height: 1.4;
          }
          .header-invoice-title {
            position: absolute;
            right: 15mm;
            bottom: 8px;
            text-align: right;
            font-size: 24px;
            font-weight: 400;
            color: ${themeColor};
            letter-spacing: -0.2px;
            line-height: 1.15;
            white-space: nowrap;
          }
          .invoice-body {
            padding: 26px 15mm 28mm 15mm;
          }
          .customer-info-left {
            max-width: 45%;
            margin-bottom: 26px;
          }
          .customer-name {
            font-size: 13px;
            font-weight: 400;
            color: #0f172a;
            line-height: 1.4;
            margin-bottom: 2px;
          }
          .customer-address-line {
            font-size: 12.5px;
            color: #475569;
            line-height: 1.4;
          }
          .invoice-meta-row {
            display: flex;
            margin-bottom: 24px;
          }
          .meta-item-date {
            width: 52%;
          }
          .meta-item-due {
            width: 48%;
          }
          .meta-item-label {
            font-size: 12px;
            font-weight: 700;
            color: #0f172a;
            margin-bottom: 3px;
          }
          .meta-item-value {
            font-size: 12px;
            font-weight: 400;
            color: #0f172a;
          }
          .odoo-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
            margin-bottom: 18px;
          }
          .odoo-table th {
            font-size: 11.5px;
            font-weight: 600;
            color: #334155;
            padding: 9px 10px;
            border-bottom: 1px solid #cbd5e1;
            background: transparent;
          }
          .odoo-table tbody tr:nth-child(odd) {
            background-color: #f1f3f5;
          }
          .odoo-table tbody tr:nth-child(even) {
            background-color: #ffffff;
          }
          .odoo-totals-container {
            display: flex;
            justify-content: flex-end;
            margin-top: 10px;
          }
          .odoo-totals-block {
            width: 310px;
          }
          .odoo-total-row {
            display: flex;
            justify-content: space-between;
            padding: 5px 12px;
            font-size: 13px;
            color: #334155;
          }
          .odoo-total-row span:first-child {
            font-weight: 600;
          }
          .odoo-total-row span:last-child {
            color: #0f172a;
            font-weight: 400;
          }
          .odoo-total-grand {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #ebe8e4;
            padding: 9px 12px;
            margin-top: 6px;
            font-size: 13.5px;
            font-weight: 700;
            color: ${themeColor};
            border-radius: 2px;
          }
          .odoo-footer-line {
            position: absolute;
            bottom: 12mm;
            left: 15mm;
            right: 15mm;
            padding-top: 10px;
            border-top: 1px solid #cbd5e1;
            text-align: center;
            font-size: 10.5px;
            color: #64748b;
          }
          @media print {
            html, body {
              width: 100% !important;
              height: 100% !important;
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
            }
            .odoo-invoice-document {
              padding: 0 !important;
              max-width: 100% !important;
              min-height: 297mm !important;
              margin: 0 !important;
              position: relative !important;
            }
            .header-container {
              height: 148px !important;
            }
            .header-content {
              padding: 0 15mm !important;
              height: 100% !important;
              position: relative !important;
            }
            .header-top-row {
              height: 100% !important;
            }
            .company-logo-box {
              height: 100% !important;
              display: flex !important;
              align-items: center !important;
            }
            .company-details-right {
              padding-top: 18px !important;
            }
            .header-invoice-title {
              position: absolute !important;
              right: 15mm !important;
              bottom: 8px !important;
            }
            .invoice-body {
              padding: 26px 15mm 28mm 15mm !important;
            }
            .odoo-footer-line {
              position: fixed !important;
              bottom: 12mm !important;
              left: 15mm !important;
              right: 15mm !important;
            }
            body > :not(.odoo-invoice-document) {
              display: none !important;
            }
            * {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
          }
        </style>
      </head>
      <body>
        <div class="odoo-invoice-document">
          <div class="header-container">
            <svg class="header-bg-svg" viewBox="0 0 800 148" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
              <path d="${headerPathD}" fill="${headerBgColor}" />
            </svg>
            <div class="header-content">
              <div class="header-top-row">
                <div class="company-logo-box">
                  ${logoUrl ? `<img src="${logoUrl}" class="company-logo" alt="${companyName}" />` : ''}
                </div>
                <div class="company-details-right">
                  ${companyLines.map((line, idx) => `<div class="${idx === 0 ? 'company-name' : 'company-address-line'}">${line}</div>`).join('')}
                </div>
              </div>
              <div class="header-invoice-title">
                ${titleText}
              </div>
            </div>
          </div>

          <div class="invoice-body">
            <div class="customer-info-left">
              ${vendorLines.map((line, idx) => `<div class="${idx === 0 ? 'customer-name' : 'customer-address-line'}">${line}</div>`).join('')}
            </div>

            <div class="invoice-meta-row">
              <div class="meta-item-date">
                <div class="meta-item-label">Bill Date</div>
                <div class="meta-item-value">${billDate}</div>
              </div>
              <div class="meta-item-due">
                <div class="meta-item-label">Due Date</div>
                <div class="meta-item-value">${dueDate}</div>
              </div>
            </div>

            <table class="odoo-table">
              <thead>
                <tr>
                  <th style="text-align: left;">Description</th>
                  <th style="text-align: right; width: 75px;">Quantity</th>
                  <th style="text-align: right; width: 90px;">Unit Price</th>
                  <th style="text-align: right; width: 140px;">Taxes</th>
                  <th style="text-align: right; width: 110px;">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${linesHtml}
              </tbody>
            </table>

            <div class="odoo-totals-container">
              <div class="odoo-totals-block">
                <div class="odoo-total-row">
                  <span>Untaxed Amount</span>
                  <span>₹ ${amountUntaxed}</span>
                </div>
                ${taxBreakdownHtml}
                <div class="odoo-total-grand">
                  <span>Total</span>
                  <span>₹ ${amountTotal}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="odoo-footer-line">
            ${companyName} ${profile?.email ? `• ${profile.email}` : ''} ${profile?.mobile_number ? `• ${profile.mobile_number}` : ''}
          </div>
        </div>
      </body>
      </html>
    `;
  }
}
