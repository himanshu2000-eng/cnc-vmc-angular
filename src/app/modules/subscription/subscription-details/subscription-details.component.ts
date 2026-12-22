import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { IndustryService } from '../../../core/services/industry.service';
import { ChatService } from '../../../core/services/chat.service';
import { ToastService } from '../../../core/services/toast.service';
import { IdName } from '../../../core/models/common.model';
import { CommonDropdownOption, CommonDropdownValue } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { confirmSubscriptionChatToggle } from '../../../shared/utils/chat-confirmation.util';
import { toDateInputValue } from '../../../shared/utils/date.util';
import { EntityLinkOrigin, readEntityLinkOrigin } from '../../../shared/utils/entity-route.util';
import { CreateAccountMoveRequest } from '../../customer/customer.model';
import { CustomerService } from '../../customer/customer.service';
import { LoadChartOfAccountsModalComponent } from '../load-chart-of-accounts-modal/load-chart-of-accounts-modal.component';
import {
  ServiceProductDropdownItem,
  SubscriptionFormData,
  SubscriptionLine,
  SubscriptionLinePayload,
  SubscriptionListItem,
  SubscriptionStatus,
  TaxDropdownItem,
  UpdateSubscriptionRequest,
} from '../subscription.model';
import { SubscriptionService } from '../subscription.service';

type SubscriptionStatusRibbonTone = SubscriptionStatus | 'unknown';

interface SubscriptionEditFormValue {
  industry_id: number | null;
  mobile_user_id: number | null;
  start_date: string | null;
  end_date: string | null;
}

@Component({
  selector: 'app-subscription-details',
  templateUrl: './subscription-details.component.html',
  styleUrls: ['./subscription-details.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubscriptionDetailsComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly industryService = inject(IndustryService);
  private readonly chatService = inject(ChatService);
  private readonly customerService = inject(CustomerService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly modalService = inject(NgbModal);

  readonly subscription = signal<SubscriptionListItem | null>(null);
  readonly isLoading = signal(false);
  readonly isStatusUpdating = signal(false);
  readonly isChatUpdating = signal(false);
  readonly isEditing = signal(false);
  readonly isSaving = signal(false);
  origin: EntityLinkOrigin | null = null;
  readonly isCreatingInvoice = signal(false);
  readonly isIndustriesLoading = signal(false);
  readonly isMobileUsersLoading = signal(false);
  readonly industries = signal<IdName[]>([]);
  readonly mobileUsers = signal<IdName[]>([]);
  readonly serviceProducts = signal<ServiceProductDropdownItem[]>([]);
  readonly taxes = signal<TaxDropdownItem[]>([]);
  readonly isServiceProductsLoading = signal(false);
  readonly isTaxesLoading = signal(false);
  readonly isProductDropdownOpen = signal(false);
  readonly isTaxDropdownOpen = signal(false);
  readonly taxIncluded = signal(false);
  readonly currentRecordId = signal<number | null>(null);
  readonly recordIds = signal<number[]>([]);
  private formRequestId = 0;

  readonly customerLinkOrigin = computed<EntityLinkOrigin>(() => {
    const item = this.subscription();
    return {
      label: 'Subscriptions',
      commands: ['/subscriptions'],
      iconSrc: 'assets/subscription/subscription.png',
      recordLabel: item?.name ?? null,
      recordCommands: item?.id ? ['/subscriptions', 'details', item.id] : ['/subscriptions'],
    };
  });

  readonly industryLinkOrigin = computed<EntityLinkOrigin>(() => {
    const item = this.subscription();
    return {
      label: 'Subscriptions',
      commands: ['/subscriptions'],
      iconSrc: 'assets/subscription/subscription.png',
      recordLabel: item?.name ?? null,
      recordCommands: item?.id ? ['/subscriptions', 'details', item.id] : ['/subscriptions'],
    };
  });

  readonly editForm = this.formBuilder.group({
    industry_id: [null as number | null, Validators.required],
    mobile_user_id: [null as number | null, Validators.required],
    start_date: [''],
    end_date: [''],
    lines: this.formBuilder.array([]),
  });

  readonly selectedIndustryId = toSignal(this.editForm.controls.industry_id.valueChanges, {
    initialValue: this.editForm.controls.industry_id.value,
  });

  readonly selectedMobileUserId = toSignal(this.editForm.controls.mobile_user_id.valueChanges, {
    initialValue: this.editForm.controls.mobile_user_id.value,
  });

  readonly isItemDropdownOpen = computed(
    () => this.isProductDropdownOpen() || this.isTaxDropdownOpen(),
  );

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
      subtitle: `${tax.percentage}%`,
    })),
  );

  readonly selectedIndustryLabel = computed(
    () => this.getOptionName(this.industries(), this.selectedIndustryId()) ?? '',
  );

  readonly selectedMobileUserLabel = computed(
    () => this.getOptionName(this.mobileUsers(), this.selectedMobileUserId()) ?? '',
  );

  get editLines(): FormArray {
    return this.editForm.controls.lines;
  }

  ngOnInit(): void {
    this.origin = readEntityLinkOrigin(this.router);
    this.recordIds.set(this.readRecordIds(history.state?.recordIds));
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const subscriptionId = Number(params.get('id'));
      if (!Number.isFinite(subscriptionId) || subscriptionId <= 0) return;

      this.currentRecordId.set(subscriptionId);
      this.loadSubscriptionData(subscriptionId);
    });
    this.editForm.controls.mobile_user_id.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      if (!this.isEditing()) return;
      this.onCustomerSelected(this.commonHelper.toNullableNumber(value));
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
    return this.isEditing() || this.isSaving() || this.isStatusUpdating() || this.isCreatingInvoice();
  }

  private openRecord(subscriptionId: number): void {
    if (this.isNavigationBlocked()) return;
    void this.router.navigate(['/subscriptions', 'details', subscriptionId], {
      state: { recordIds: this.recordIds(), origin: this.origin },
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

  private loadSubscriptionData(subscriptionId: number): void {
    const currentSubscription = this.subscription();
    if (currentSubscription && Number(currentSubscription.id) !== subscriptionId) {
      this.subscription.set(null);
      this.isEditing.set(false);
      this.editForm.reset();
      this.editLines.clear();
    }

    const navigationSubscription = this.router.getCurrentNavigation()?.extras.state?.['subscription'];
    const savedSubscription = history.state?.subscription;
    const subscription = this.isSubscription(navigationSubscription, subscriptionId)
      ? navigationSubscription
      : this.isSubscription(savedSubscription, subscriptionId)
        ? savedSubscription
        : null;

    if (subscription) {
      this.subscription.set(subscription);
      this.taxIncluded.set(Boolean(subscription.tax_included));
    }

    const fallback = this.subscription();
    this.loadSubscriptionForm(
      subscriptionId,
      fallback && Number(fallback.id) === subscriptionId ? fallback : null,
    );
  }

  backToSubscriptions(): void {
    if (this.origin) {
      void this.router.navigate(this.origin.commands);
      return;
    }
    void this.router.navigate(['/subscriptions']);
  }

  backToOriginRecord(): void {
    const origin = this.origin;
    if (!origin?.recordCommands) return;
    void this.router.navigate(origin.recordCommands, { state: origin.recordState });
  }

  openInvoices(subscription: SubscriptionListItem): void {
    const subscriptionId = Number(subscription.id);
    if (!Number.isFinite(subscriptionId) || subscriptionId <= 0) {
      this.toastService.error('Subscription ID Is Unavailable');
      return;
    }

    const invoiceCount = this.getInvoiceCount(subscription.invoice_count);
    const invoiceId = this.commonHelper.getRecordId(subscription.invoice_id);

    if (invoiceCount === 1 && invoiceId !== null) {
      void this.router.navigate(['/customers/invoices/details', invoiceId], {
        state: {
          subscriptionId: this.route.snapshot.paramMap.get('id'),
          subscriptionNumber: subscription.name,
        },
      });
      return;
    }

    void this.router.navigate(['/customers', 'invoices'], {
      queryParams: { subscriptionId: subscriptionId },
      state: {
        subscriptionId: this.route.snapshot.paramMap.get('id'),
        subscriptionNumber: subscription.name,
      },
    });
  }

  getInvoiceCount(invoiceCount: number | null | undefined): number {
    return Math.max(0, Math.trunc(this.commonHelper.toNumber(invoiceCount)));
  }

  onTaxDropdownOpenStateChange(isOpen: boolean): void {
    this.isTaxDropdownOpen.set(isOpen);
  }

  onProductDropdownOpenStateChange(isOpen: boolean): void {
    this.isProductDropdownOpen.set(isOpen);
  }

  createInvoice(subscription: SubscriptionListItem): void {
    if (this.isCreatingInvoice() || !this.isCurrentStatus(subscription.status_name, 'Active')) return;

    const payload = this.createInvoicePayload(subscription);
    if (!payload) {
      this.toastService.error('Subscription Is Missing The Information Required To Create An Invoice');
      return;
    }

    this.isCreatingInvoice.set(true);
    this.customerService.createAccountMove(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isCreatingInvoice.set(false);

        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed To Create Invoice');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Invoice Created Successfully');

        if (response.data?.id) {
          void this.router.navigate(['/customers/invoices/details', response.data.id], {
            state: {
              subscriptionId: this.route.snapshot.paramMap.get('id'),
              subscriptionNumber: subscription.name,
            },
          });
        }
      },
      error: (error: Error) => {
        this.isCreatingInvoice.set(false);
        this.toastService.error(error.message?.trim() || 'Failed To Create Invoice');
      },
    });
  }

  startEditing(): void {
    const subscription = this.subscription();
    if (!subscription || this.isLoading() || this.isSaving()) return;

    this.taxIncluded.set(Boolean(subscription.tax_included));
    this.editForm.reset({
      industry_id: subscription.industry_id,
      mobile_user_id: subscription.mobile_user_id,
      start_date: toDateInputValue(subscription.start_date),
      end_date: toDateInputValue(subscription.end_date),
    });
    this.editLines.clear();
    for (const line of subscription.lines ?? []) {
      this.editLines.push(this.createEditLine(line));
    }
    this.isEditing.set(true);
    this.onCustomerSelected(this.commonHelper.toNullableNumber(subscription.mobile_user_id));
    this.loadMobileUsers();
    this.loadServiceProducts();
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
    this.taxIncluded.set(Boolean(this.subscription()?.tax_included));
    this.editForm.reset();
    this.editLines.clear();
  }

  addEditLine(): void {
    this.editLines.push(this.createEditLine());
  }

  removeEditLine(index: number): void {
    if (index >= 0 && index < this.editLines.length) this.editLines.removeAt(index);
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

  onLineNumberChanged(index: number, controlName: 'price', value: string): void {
    const line = this.editLines.at(index);
    if (!line) return;

    line.get(controlName)?.setValue(value, { emitEvent: false });
    this.recalculateEditLine(index);
  }

  getEditLinesTotal(controlName: 'untaxed_amount' | 'tax_amount' | 'subtotal'): number {
    return this.editLines.controls.reduce((total, line) => total + this.commonHelper.toNumber(line.get(controlName)?.value), 0);
  }

  saveInlineEdit(): void {
    const subscription = this.subscription();
    if (!subscription || this.isSaving()) return;

    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      this.toastService.error('Complete All Required Subscription Fields Before Saving');
      return;
    }

    const formValue = this.editForm.getRawValue() as SubscriptionEditFormValue;
    const updatedSubscription = this.createUpdatedSubscription(subscription, formValue);

    this.isSaving.set(true);
    this.subscriptionService.updateSubscription(this.createUpdateRequest(updatedSubscription)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSaving.set(false);

        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed To Update Subscription');
          return;
        }

        this.isEditing.set(false);
        this.toastService.success(
          response.message?.trim() || 'Subscription Updated Successfully',
        );
        this.loadSubscriptionForm(updatedSubscription.id, updatedSubscription);
      },
      error: (error: Error) => {
        this.isSaving.set(false);
        this.toastService.error(error.message?.trim() || 'Failed To Update Subscription');
      },
    });
  }

  onSubscriptionToggle(): void {
    const subscription = this.subscription();
    if (!subscription || this.isStatusUpdating()) return;
    this.setSubscriptionStatus(this.isSubscriptionActive(subscription.status_name) ? 'expired' : 'live');
  }

  async onEnableChatToggle(): Promise<void> {
    const subscription = this.subscription();
    if (!subscription || this.isChatUpdating()) return;

    const nextEnableChat = !Boolean(subscription.enable_chat);
    const confirmed = await confirmSubscriptionChatToggle(this.modalService, nextEnableChat);
    if (!confirmed) return;

    this.isChatUpdating.set(true);
    this.subscriptionService
      .setSubscriptionChat({ id: subscription.id, enable_chat: nextEnableChat })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isChatUpdating.set(false);
          if (response.status === false) {
            this.toastService.error(
              response.message?.trim() || 'Failed To Update Chat Setting',
            );
            return;
          }

          const updatedSubscription: SubscriptionListItem = {
            ...subscription,
            enable_chat: response.enable_chat ?? nextEnableChat,
          };
          this.subscription.set(updatedSubscription);
          this.chatService.refreshWorkspaceSession();
          this.toastService.success(
            response.message?.trim() || (nextEnableChat ? 'Chat enabled successfully.' : 'Chat disabled successfully.'),
          );
          this.loadSubscriptionForm(subscription.id, updatedSubscription);
        },
        error: (error: Error) => {
          this.isChatUpdating.set(false);
          this.toastService.error(error.message?.trim() || 'Failed To Update Chat Setting');
        },
      });
  }

  isSubscriptionActive(statusName: string | null): boolean {
    const current = statusName?.trim().toLowerCase();
    return current === 'live' || current === 'active' || current === 'in progress';
  }

  setSubscriptionStatus(status: SubscriptionStatus): void {
    const subscription = this.subscription();
    if (!subscription || this.isStatusUpdating()) return;

    this.isStatusUpdating.set(true);
    this.subscriptionService.setSubscriptionStatus(status, { id: subscription.id }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isStatusUpdating.set(false);

        if (response.status === false) {
          this.toastService.error(
            response.message?.trim() || 'Failed To Update Subscription Status',
          );
          return;
        }

        const updatedSubscription = {
          ...subscription,
          status_name: this.getStatusLabel(status),
        };
        this.subscription.set(updatedSubscription);
        this.toastService.success(
          response.message?.trim() || 'Subscription Status Updated Successfully',
        );
        this.loadSubscriptionForm(subscription.id, updatedSubscription);
      },
      error: (error: Error) => {
        this.isStatusUpdating.set(false);
        this.toastService.error(error.message?.trim() || 'Failed To Update Subscription Status');
      },
    });
  }

  formatAmount(amount: number | null): string {
    return this.commonHelper.formatAmount(amount);
  }

  formatQuantity(quantity: number | null): string {
    const value = Number(quantity);
    return Number.isFinite(value) ? value.toFixed(2) : '-';
  }

  isCurrentStatus(currentStatus: string | null, status: string): boolean {
    const current = currentStatus?.trim().toLowerCase();
    const target = status.trim().toLowerCase();
    if (target === 'active' || target === 'live') {
      return current === 'active' || current === 'live' || current === 'in progress';
    }
    return current === target;
  }

  shouldShowLoadChartOfAccounts(statusName: string | null | undefined): boolean {
    if (!statusName) return false;
    return statusName.trim().toLowerCase() === 'active';
  }

  openLoadChartOfAccountsModal(subscription: SubscriptionListItem): void {
    const customerId = this.commonHelper.toNullableNumber(subscription.mobile_user_id);
    if (!customerId) {
      this.toastService.error('Customer ID is not available');
      return;
    }

    const modalRef = this.modalService.open(LoadChartOfAccountsModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
      size: 'lg',
    });
    modalRef.componentInstance.customerId = customerId;
  }

  getStatusRibbonTone(statusName: string | null): SubscriptionStatusRibbonTone {
    const normalizedStatus = statusName?.trim().toLowerCase();

    if (normalizedStatus === 'in progress' || normalizedStatus === 'active' || normalizedStatus === 'live') {
      return 'live';
    }
    if (
      normalizedStatus === 'draft' ||
      normalizedStatus === 'expired' ||
      normalizedStatus === 'cancelled'
    ) {
      return normalizedStatus;
    }

    return 'unknown';
  }

  getStatusRibbonLabel(statusName: string | null): string {
    const raw = statusName?.trim();
    if (!raw) return 'Unknown';
    if (raw.toLowerCase() === 'live') return 'Active';
    return raw;
  }

  shouldShowStatusRibbon(statusName: string | null): boolean {
    return Boolean(statusName?.trim());
  }

  private customerIdForStations: number | null = null;
  private industryRequestId = 0;

  private onCustomerSelected(customerId: number | null): void {
    if (customerId === this.customerIdForStations) return;

    const previousCustomerId = this.customerIdForStations;
    this.customerIdForStations = customerId;
    this.industries.set([]);
    if (previousCustomerId !== null) {
      this.editForm.controls.industry_id.setValue(null);
    }
    if (customerId) this.loadIndustries(customerId);
  }

  private loadIndustries(customerId: number): void {
    const requestId = ++this.industryRequestId;
    this.isIndustriesLoading.set(true);
    this.industryService.getCustomerIndustryList(customerId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (requestId !== this.industryRequestId) return;
        this.isIndustriesLoading.set(false);

        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed To Load Industries');
          return;
        }

        this.industries.set(this.getValidOptions(response.data));
      },
      error: (error: Error) => {
        if (requestId !== this.industryRequestId) return;
        this.isIndustriesLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed To Load Industries');
      },
    });
  }

  private loadMobileUsers(): void {
    this.isMobileUsersLoading.set(true);
    this.subscriptionService.getMobileUserDropdown({}).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isMobileUsersLoading.set(false);

        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed To Load Customers');
          return;
        }

        this.mobileUsers.set(this.getValidOptions(response.data));
      },
      error: (error: Error) => {
        this.isMobileUsersLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed To Load Customers');
      },
    });
  }

  private loadServiceProducts(): void {
    this.isServiceProductsLoading.set(true);
    this.subscriptionService.getServiceProductDropdownList('sales').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isServiceProductsLoading.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed To Load Products');
          return;
        }

        this.serviceProducts.set(
          (response.data ?? []).filter(
            (product) => Number(product.id) > 0 && Boolean(product.name?.trim()),
          ),
        );
      },
      error: (error: Error) => {
        this.isServiceProductsLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed To Load Products');
      },
    });
  }

  private loadTaxes(): void {
    this.isTaxesLoading.set(true);
    this.subscriptionService.getTaxDropdownList('sales').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isTaxesLoading.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed To Load Taxes');
          return;
        }

        this.taxes.set(
          (response.data ?? []).filter((tax) => Number(tax.id) > 0 && Boolean(tax.name?.trim())),
        );
        for (let index = 0; index < this.editLines.length; index += 1) {
          this.recalculateEditLine(index);
        }
      },
      error: (error: Error) => {
        this.isTaxesLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed To Load Taxes');
      },
    });
  }

  private createEditLine(line?: SubscriptionLine) {
    const quantity = this.commonHelper.toNumber(line?.quantity ?? 1);
    const price = this.commonHelper.toNumber(line?.price);
    const untaxedAmount = this.commonHelper.toNumber(line?.untaxed_amount ?? quantity * price);
    const taxAmount = this.commonHelper.toNumber(line?.tax_amount);

    return this.formBuilder.group({
      id: [line?.id ?? null],
      product_id: [line?.product_id ?? null, Validators.required],
      product_name: [line?.product_name ?? ''],
      quantity: [{ value: quantity, disabled: true }],
      price: [price, [Validators.required, Validators.min(0)]],
      tax_ids: [
        line?.tax_ids ?? line?.taxes?.map((tax) => tax.id) ?? (line?.tax_id ? [line.tax_id] : []),
      ],
      untaxed_amount: [untaxedAmount],
      tax_amount: [taxAmount],
      subtotal: [this.commonHelper.toNumber(line?.subtotal ?? untaxedAmount + taxAmount)],
    });
  }

  private recalculateEditLine(index: number): void {
    const line = this.editLines.at(index);
    if (!line) return;

    const quantity = this.commonHelper.toNumber(line.get('quantity')?.value);
    const price = this.commonHelper.toNumber(line.get('price')?.value);
    const taxIds = Array.isArray(line.get('tax_ids')?.value)
      ? (line.get('tax_ids')?.value as CommonDropdownValue[]).map(Number) : [];
    const percentage = this.getLineTaxPercentage(index, taxIds);
    const rate = percentage / 100;
    const lineBase = this.commonHelper.roundAmount(quantity * price);

    let untaxedAmount: number;
    let taxAmount: number;
    let subtotal: number;

    if (this.taxIncluded()) {
      subtotal = lineBase;
      untaxedAmount = rate > 0
        ? this.commonHelper.roundAmount(subtotal / (1 + rate))
        : subtotal;
      taxAmount = this.commonHelper.roundAmount(subtotal - untaxedAmount);
    } else {
      untaxedAmount = lineBase;
      taxAmount = this.commonHelper.roundAmount((untaxedAmount * percentage) / 100);
      subtotal = this.commonHelper.roundAmount(untaxedAmount + taxAmount);
    }

    line.patchValue(
      {
        untaxed_amount: untaxedAmount,
        tax_amount: taxAmount,
        subtotal,
      },
      { emitEvent: false },
    );
  }

  private getLineTaxPercentage(index: number, taxIds: number[]): number {
    const loadedTaxes = this.taxes().filter((tax) => taxIds.includes(tax.id));
    if (loadedTaxes.length) {
      return loadedTaxes.reduce((total, tax) => total + this.commonHelper.toNumber(tax.percentage), 0);
    }

    return (this.subscription()?.lines?.[index]?.taxes ?? []).filter((tax) => taxIds.includes(tax.id))
      .reduce((total, tax) => total + this.commonHelper.toNumber(tax.percentage), 0);
  }

  private createUpdatedSubscription(subscription: SubscriptionListItem, value: SubscriptionEditFormValue): SubscriptionListItem {
    const industryId = this.commonHelper.toNullableNumber(value.industry_id);
    const mobileUserId = this.commonHelper.toNullableNumber(value.mobile_user_id);

    const lines = this.editLines.getRawValue().map((line, index) => {
      const taxIds = (line.tax_ids ?? []).map(Number).filter((id) => id > 0);
      const existingLine = subscription.lines?.[index];

      return {
        ...existingLine,
        id: this.commonHelper.toNullableNumber(line.id),
        product_id: this.commonHelper.toNullableNumber(line.product_id),
        product_name: line.product_name ?? existingLine?.product_name ?? null,
        quantity: this.commonHelper.toNullableNumber(line.quantity) ?? 1,
        price: this.commonHelper.toNullableNumber(line.price),
        tax_ids: taxIds,
        taxes: this.getSelectedTaxes(taxIds, existingLine),
        untaxed_amount: this.commonHelper.toNumber(line.untaxed_amount),
        tax_amount: this.commonHelper.toNumber(line.tax_amount),
        subtotal: this.commonHelper.toNumber(line.subtotal),
      } as SubscriptionLine;
    });

    return {
      ...subscription,
      industry_id: industryId,
      industry_name:
        this.getOptionName(this.industries(), industryId) ?? subscription.industry_name,
      mobile_user_id: mobileUserId,
      mobile_user_name:
        this.getOptionName(this.mobileUsers(), mobileUserId) ?? subscription.mobile_user_name,
      start_date: this.commonHelper.toNullableText(value.start_date),
      end_date: this.commonHelper.toNullableText(value.end_date),
      tax_included: this.taxIncluded(),
      lines,
      amount_untaxed: this.commonHelper.roundAmount(
        lines.reduce((total, line) => total + this.commonHelper.toNumber(line.untaxed_amount), 0),
      ),
      amount_tax: this.commonHelper.roundAmount(
        lines.reduce((total, line) => total + this.commonHelper.toNumber(line.tax_amount), 0),
      ),
      amount_total: this.commonHelper.roundAmount(
        lines.reduce((total, line) => total + this.commonHelper.toNumber(line.subtotal), 0),
      ),
    };
  }

  private getSelectedTaxes(taxIds: number[], existingLine?: SubscriptionLine) {
    return taxIds.map((taxId) => {
      const tax =
        this.taxes().find((item) => item.id === taxId) ??
        existingLine?.taxes?.find((item) => item.id === taxId);
      return {
        id: taxId,
        name: tax?.name ?? `Tax ${taxId}`,
        percentage: this.commonHelper.toNumber(tax?.percentage),
      };
    });
  }

  private createUpdateRequest(subscription: SubscriptionListItem): UpdateSubscriptionRequest {
    return {
      id: subscription.id,
      industry_id: subscription.industry_id,
      mobile_user_id: subscription.mobile_user_id,
      start_date: subscription.start_date,
      end_date: subscription.end_date,
      is_invoice_cancelled: subscription.is_invoice_cancelled,
      tax_included: this.taxIncluded(),
      lines: subscription.lines?.map((line) => this.toLinePayload(line)) ?? null,
    };
  }

  private createInvoicePayload(subscription: SubscriptionListItem): CreateAccountMoveRequest | null {
    const mobileUserId = this.commonHelper.toNullableNumber(subscription.mobile_user_id);
    const subscriptionId = this.commonHelper.toNullableNumber(subscription.id);
    const lines = (subscription.lines ?? [])
      .filter((line) => this.commonHelper.toPositiveNumber(line.product_id) !== null)
      .map((line) => ({
        product_id: Number(line.product_id),
        quantity: this.commonHelper.toPositiveNumber(line.quantity) ?? 1,
        price: this.commonHelper.toNumber(line.price),
        tax_ids: (line.tax_ids ?? (line.tax_id ? [line.tax_id] : [])).map(Number).filter((id) => id > 0),
      }));

    if (mobileUserId === null || mobileUserId <= 0 ||
      subscriptionId === null || subscriptionId <= 0 ||
      lines.length === 0
    ) {
      return null;
    }

    return {
      mobile_user_id: mobileUserId,
      subscription_id: subscriptionId,
      move_date: this.getToday(),
      tax_included: Boolean(subscription.tax_included),
      lines,
      payments: [],
      state: 'draft',
    };
  }

  private toLinePayload(line: SubscriptionLine): SubscriptionLinePayload {
    return {
      id: line.id,
      product_id: line.product_id,
      price: line.price,
      quantity: line.quantity ?? 1,
      tax_ids: line.tax_ids ?? (line.tax_id ? [line.tax_id] : []),
    };
  }

  private getToday(): string {
    return toDateInputValue(new Date());
  }

  private getValidOptions(options: IdName[] | null | undefined): IdName[] {
    if (!Array.isArray(options)) return [];
    return options.filter((option) => Number(option.id) > 0 && Boolean(option.name?.trim()));
  }

  private getOptionName(options: IdName[], id: number | null): string | null {
    if (id === null) return null;
    return options.find((option) => Number(option.id) === id)?.name ?? null;
  }

  private loadSubscriptionForm(subscriptionId: number, fallbackSubscription: SubscriptionListItem | null): void {
    const requestId = ++this.formRequestId;
    this.isLoading.set(true);
    this.subscriptionService.getSubscriptionForm(subscriptionId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (requestId !== this.formRequestId) return;
        this.isLoading.set(false);
        if (response.status === false || !response.data) {
          this.toastService.error(
            response.message?.trim() || 'Failed To Load Subscription Details',
          );
          return;
        }
        this.subscription.set(this.mapSubscriptionForm(response.data, fallbackSubscription));
        this.taxIncluded.set(Boolean(this.subscription()?.tax_included));
      },
      error: (error: Error) => {
        if (requestId !== this.formRequestId) return;
        this.isLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed To Load Subscription Details');
      },
    });
  }

  private mapSubscriptionForm(data: SubscriptionFormData, fallbackSubscription: SubscriptionListItem | null): SubscriptionListItem {
    return {
      id: data.id,
      name: data.name ?? fallbackSubscription?.name ?? '',
      status_id: data.status_id,
      status_name: data.status_name ?? fallbackSubscription?.status_name ?? null,
      amount_untaxed: data.amount_untaxed,
      amount_tax: data.amount_tax,
      amount_total: data.amount_total,
      tax_included: data.tax_included ?? fallbackSubscription?.tax_included ?? false,
      enable_chat: Boolean(data.enable_chat ?? fallbackSubscription?.enable_chat ?? false),
      invoice_count: data.invoice_count ?? fallbackSubscription?.invoice_count ?? 0,
      invoice_id: data.invoice_id ?? fallbackSubscription?.invoice_id ?? null,
      lines: data.lines ?? fallbackSubscription?.lines ?? [],
      industry_id: data.industry_id ?? fallbackSubscription?.industry_id ?? null,
      industry_name: data.industry_name ?? fallbackSubscription?.industry_name ?? null,
      create_date: data.create_date ?? fallbackSubscription?.create_date ?? null,
      start_date: data.start_date ?? fallbackSubscription?.start_date ?? null,
      end_date: data.end_date ?? fallbackSubscription?.end_date ?? null,
      is_invoice_cancelled: data.is_invoice_cancelled ?? fallbackSubscription?.is_invoice_cancelled ?? false,
      mobile_user_id: data.mobile_user_id ?? fallbackSubscription?.mobile_user_id ?? null,
      mobile_user_name: data.mobile_user_name ?? fallbackSubscription?.mobile_user_name ?? null,
    };
  }

  private getStatusLabel(status: SubscriptionStatus): string {
    if (status === 'live') return 'Active';
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  private isSubscription(value: unknown, subscriptionId: number): value is SubscriptionListItem {
    if (!value || typeof value !== 'object') return false;
    return Number((value as { id?: unknown }).id) === subscriptionId;
  }
}
