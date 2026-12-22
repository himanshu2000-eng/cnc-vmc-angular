import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { MobileUserFormData, MobileUserFuelStationRelation, UpdateUserRequest } from '../../users/pages/users-page/users-page.model';
import { UsersService } from '../../users/pages/users-page/users-page.service';
import { CustomerChartOfAccountItem, CustomerDefaultAccountsData } from '../../subscription/subscription.model';
import { AddEditCustomerComponent } from '../add-edit-customer/add-edit-customer.component';
import { FuelstationCustomerList, UpdateCustomerDefaultAccountsPayload } from '../customer.model';
import { CustomerService } from '../customer.service';
import { ENTITY_LINK_ORIGIN_KEY, EntityLinkOrigin, readEntityLinkOrigin } from '../../../shared/utils/entity-route.util';
import { LogoDocument } from '../../../shared/components/logo-upload/logo-upload.model';

const ACCOUNT_FIELDS = [
  'default_sales_account_id',
  'default_purchase_account_id',
  'default_account_receivable_id',
  'default_account_payable_id',
  'default_account_tax_received_id',
  'default_account_tax_paid_id',
  'default_payment_account_id',
  'default_inventory_account_id',
  'default_cogs_account_id',
] as const;

type AccountFieldKey = typeof ACCOUNT_FIELDS[number];

type ReportingColorControlName =
  | 'reporting_theme_color'
  | 'reporting_label_color'
  | 'reporting_value_color'
  | 'reporting_table_header_color';

function toAccountId(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
}

@Component({
  selector: 'app-customer-detail',
  standalone: false,
  templateUrl: './customer-detail.component.html',
  styleUrl: './customer-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly usersService = inject(UsersService);
  private readonly customerService = inject(CustomerService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  readonly customer = signal<MobileUserFormData | null>(null);
  readonly isLoading = signal(false);
  readonly fuelStations = signal<MobileUserFuelStationRelation[]>([]);
  readonly isFuelStationsLoading = signal(false);

  readonly currentCustomerId = signal<number | null>(null);
  readonly customerIds = signal<number[]>([]);
  origin: EntityLinkOrigin | null = null;

  readonly linkOrigin = computed<EntityLinkOrigin>(() => {
    const item = this.customer();
    const id = item?.id ?? this.currentCustomerId();
    return {
      label: 'Customers',
      commands: ['/customers', 'customers'],
      iconSrc: 'assets/customers/customers.png',
      recordLabel: item?.name || (id ? `Customer #${id}` : null),
      recordCommands: id ? ['/customers', 'customers', 'details', id] : ['/customers', 'customers'],
    };
  });

  readonly activeTab = signal<'fuel-stations' | 'chart-of-accounts' | 'reporting'>('fuel-stations');

  // Reporting tab signals & form
  readonly isSavingReporting = signal(false);
  readonly isEditingReporting = signal(false);
  readonly hasReportingChanges = signal(false);

  readonly reportingStates = signal<readonly CommonDropdownOption[]>([]);
  readonly isReportingStatesLoading = signal(false);
  readonly reportingCities = signal<readonly CommonDropdownOption[]>([]);
  readonly isReportingCitiesLoading = signal(false);
  readonly reportingStateLabel = signal('');
  readonly reportingCityLabel = signal('');
  readonly reportingLogoUrl = signal<string | null>(null);
  readonly reportingWatermarkLogoUrl = signal<string | null>(null);

  private readonly reportingColorDefaults: Record<ReportingColorControlName, string> = {
    reporting_theme_color: '#094E90',
    reporting_label_color: '#0F172A',
    reporting_value_color: '#212529',
    reporting_table_header_color: '#094E90',
  };

  private initialReportingValues = {
    reporting_company_name: '',
    reporting_phone: '',
    reporting_email: '',
    reporting_gst_number: '',
    reporting_vat_number: '',
    reporting_cin_number: '',
    reporting_theme_color: this.reportingColorDefaults.reporting_theme_color,
    reporting_label_color: this.reportingColorDefaults.reporting_label_color,
    reporting_value_color: this.reportingColorDefaults.reporting_value_color,
    reporting_table_header_color: this.reportingColorDefaults.reporting_table_header_color,
    reporting_street: '',
    reporting_state_id: null as number | null,
    reporting_city_id: null as number | null,
    reporting_pincode: '',
    reporting_logo_url: '',
    reporting_watermark_logo_url: '',
  };

  readonly reportingForm = this.formBuilder.group({
    reporting_company_name: [{ value: '', disabled: true }],
    reporting_phone: [{ value: '', disabled: true }],
    reporting_email: [{ value: '', disabled: true }],
    reporting_gst_number: [{ value: '', disabled: true }],
    reporting_vat_number: [{ value: '', disabled: true }],
    reporting_cin_number: [{ value: '', disabled: true }],
    reporting_theme_color: [{ value: this.reportingColorDefaults.reporting_theme_color, disabled: true }],
    reporting_label_color: [{ value: this.reportingColorDefaults.reporting_label_color, disabled: true }],
    reporting_value_color: [{ value: this.reportingColorDefaults.reporting_value_color, disabled: true }],
    reporting_table_header_color: [
      { value: this.reportingColorDefaults.reporting_table_header_color, disabled: true },
    ],
    reporting_logo: [{ value: null as LogoDocument | null, disabled: true }],
    reporting_watermark_logo: [{ value: null as LogoDocument | null, disabled: true }],
    reporting_street: [{ value: '', disabled: true }],
    reporting_state_id: [{ value: null as number | null, disabled: true }],
    reporting_city_id: [{ value: null as number | null, disabled: true }],
    reporting_pincode: [{ value: '', disabled: true }],
  });

  reportingColorValue(controlName: ReportingColorControlName): string {
    const val = this.reportingForm.controls[controlName].value;
    if (val && /^#[0-9A-Fa-f]{6}$/.test(val.trim())) {
      return val.trim();
    }
    return this.reportingColorDefaults[controlName];
  }

  // Chart of accounts signals
  readonly isAccountsLoading = signal(false);
  readonly isSavingAccounts = signal(false);
  readonly isEditingAccounts = signal(false);
  readonly hasAccountChanges = signal(false);
  readonly isChartOfAccountsLoaded = signal(false);

  readonly customerAccounts = signal<CustomerChartOfAccountItem[]>([]);

  readonly salesAccountLabel = signal('');
  readonly purchaseAccountLabel = signal('');
  readonly receivableAccountLabel = signal('');
  readonly payableAccountLabel = signal('');
  readonly taxReceivedAccountLabel = signal('');
  readonly taxPaidAccountLabel = signal('');
  readonly paymentAccountLabel = signal('');
  readonly inventoryAccountLabel = signal('');
  readonly cogsAccountLabel = signal('');

  private readonly initialAccountValues = new Map<AccountFieldKey, number | null>();

  readonly accountOptions = computed<readonly CommonDropdownOption[]>(() => {
    return this.customerAccounts().map((acc) => ({
      id: acc.id,
      name: acc.code ? `${acc.code} - ${acc.name}` : acc.name,
      value: acc.id,
    }));
  });

  readonly accountForm = this.formBuilder.group({
    default_sales_account_id: [{ value: null as number | null, disabled: true }],
    default_purchase_account_id: [{ value: null as number | null, disabled: true }],
    default_account_receivable_id: [{ value: null as number | null, disabled: true }],
    default_account_payable_id: [{ value: null as number | null, disabled: true }],
    default_account_tax_received_id: [{ value: null as number | null, disabled: true }],
    default_account_tax_paid_id: [{ value: null as number | null, disabled: true }],
    default_payment_account_id: [{ value: null as number | null, disabled: true }],
    default_inventory_account_id: [{ value: null as number | null, disabled: true }],
    default_cogs_account_id: [{ value: null as number | null, disabled: true }],
  });

  ngOnInit(): void {
    this.origin = readEntityLinkOrigin(this.router);
    const stateIds = history.state?.customerIds;
    if (Array.isArray(stateIds) && stateIds.length > 0) {
      this.customerIds.set(stateIds);
    }

    this.accountForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.checkAccountChanges();
      this.updateLabelsFromOptions();
    });

    this.reportingForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.checkReportingChanges();
    });

    this.reportingForm.controls.reporting_state_id.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((stateId) => {
        const id = stateId ? Number(stateId) : null;
        if (id) {
          const opt = this.reportingStates().find((s) => s.id === id);
          if (opt) {
            this.reportingStateLabel.set(opt.name);
          }
          this.loadReportingCities(id);
        } else {
          this.reportingStateLabel.set('');
          this.reportingCities.set([]);
          this.reportingForm.controls.reporting_city_id.setValue(null, { emitEvent: false });
          this.reportingCityLabel.set('');
        }
      });

    this.reportingForm.controls.reporting_city_id.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((cityId) => {
        const id = cityId ? Number(cityId) : null;
        if (id) {
          const opt = this.reportingCities().find((c) => c.id === id);
          if (opt) {
            this.reportingCityLabel.set(opt.name);
          }
        } else {
          this.reportingCityLabel.set('');
        }
      });

    this.loadReportingStates();

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const customerId = Number(params.get('id'));
      if (!Number.isFinite(customerId) || customerId <= 0) {
        this.toastService.error('Customer ID not found');
        return;
      }

      this.currentCustomerId.set(customerId);
      this.loadCustomer(customerId);
      this.loadFuelStations(customerId);
      this.loadCustomerDefaultAccounts(customerId);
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
      void this.router.navigate(['/customers', 'customers', 'details', prevId], {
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
      void this.router.navigate(['/customers', 'customers', 'details', nextId], {
        state: { customerIds: ids, origin: this.origin },
      });
    }
  }

  backToCustomers(): void {
    if (this.origin) {
      void this.router.navigate(this.origin.commands);
      return;
    }
    void this.router.navigate(['/customers', 'customers']);
  }

  backToOriginRecord(): void {
    const origin = this.origin;
    if (!origin?.recordCommands) return;
    void this.router.navigate(origin.recordCommands, { state: origin.recordState });
  }

  openPartnerLedger(): void {
    const partnerId = this.currentCustomerId();
    if (!partnerId || partnerId <= 0) return;

    void this.router.navigate(['/admin-reporting', 'partner-ledger'], {
      queryParams: { partner_id: partnerId },
      state: {
        [ENTITY_LINK_ORIGIN_KEY]: {
          label: 'Customers',
          commands: ['/customers', 'customers', 'details', partnerId],
          iconSrc: 'assets/customers/customers.png',
        } satisfies EntityLinkOrigin,
      },
    });
  }

  openEditCustomer(): void {
    const currentCustomer = this.customer();
    if (!currentCustomer) return;

    const modalRef = this.modalService.open(AddEditCustomerComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.customer = {
      id: currentCustomer.id,
      name: currentCustomer.name || '',
      email: currentCustomer.email || '',
      mobile_number: currentCustomer.mobile_number || '',
      type_id: 0,
      type_name: '',
      industry_id: 0,
      fuel_station_name: '',
      user_role_id: currentCustomer.user_role_id || 0,
      user_role_name: currentCustomer.user_role_name || '',
      street: currentCustomer.street || '',
      city_id: currentCustomer.city_id,
      city_name: currentCustomer.city_name,
      state_id: currentCustomer.state_id || 0,
      country_id: currentCustomer.country_id || 0,
      is_active: currentCustomer.is_active,
      two_factor_authentication: false,
      image_url: currentCustomer.image_url,
      credit_limit: currentCustomer.credit_limit,
      apply_credit: currentCustomer.apply_credit,
      account_receivable_id: currentCustomer.account_receivable_id,
      account_receivable_code: currentCustomer.account_receivable_code,
      account_receivable_name: currentCustomer.account_receivable_name,
      account_payable_id: currentCustomer.account_payable_id,
      account_payable_code: currentCustomer.account_payable_code,
      account_payable_name: currentCustomer.account_payable_name,
    } as FuelstationCustomerList;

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
    const cleanCode = code?.trim();
    const cleanName = name?.trim();
    if (cleanCode && cleanName) return `${cleanCode} - ${cleanName}`;
    return cleanCode || cleanName || '-';
  }

  private loadCustomer(customerId: number): void {
    this.isLoading.set(true);
    this.usersService.getMobileUserForm(customerId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.status === false || !response.data) {
          this.toastService.error(response.message?.trim() || 'Failed to load customer details');
          return;
        }

        this.customer.set(response.data);
        this.populateReportingData(response.data);
      },
      error: (error: Error) => {
        this.isLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to load customer details');
      },
    });
  }

  private loadFuelStations(customerId: number): void {
    const currentUserId = Number(this.authService.currentUser()?.id);
    this.isFuelStationsLoading.set(true);
    this.usersService.getMobileUserFuelStationRelations({
      limit: 80,
      mobile_user_id: customerId,
      page: 1,
      user_id: Number.isFinite(currentUserId) && currentUserId > 0 ? currentUserId : customerId,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isFuelStationsLoading.set(false);
        if (response.status === false) {
          this.fuelStations.set([]);
          this.toastService.error(response.message?.trim() || 'Failed to load fuel stations');
          return;
        }
        this.fuelStations.set(response.data ?? []);
      },
      error: (error: Error) => {
        this.isFuelStationsLoading.set(false);
        this.fuelStations.set([]);
        this.toastService.error(error.message?.trim() || 'Failed to load fuel stations');
      },
    });
  }

  setActiveTab(tab: 'fuel-stations' | 'chart-of-accounts' | 'reporting'): void {
    this.activeTab.set(tab);
  }

  startEditingAccounts(): void {
    this.isEditingAccounts.set(true);
    this.accountForm.enable({ emitEvent: false });
  }

  cancelEditingAccounts(): void {
    const patchValues: Partial<Record<AccountFieldKey, number | null>> = {};
    for (const key of ACCOUNT_FIELDS) {
      patchValues[key] = this.initialAccountValues.get(key) ?? null;
    }
    this.accountForm.patchValue(patchValues, { emitEvent: false });
    this.updateLabelsFromOptions();
    this.accountForm.disable({ emitEvent: false });
    this.isEditingAccounts.set(false);
    this.hasAccountChanges.set(false);
  }

  saveAccountChanges(): void {
    const customerId = this.currentCustomerId();
    if (!customerId) return;

    if (!this.hasAccountChanges() || this.isSavingAccounts()) return;

    const changedFields: Partial<Record<AccountFieldKey, number>> = {};
    for (const key of ACCOUNT_FIELDS) {
      const current = toAccountId(this.accountForm.get(key)?.value);
      const initial = this.initialAccountValues.get(key) ?? null;
      if (current !== null && current !== initial) {
        changedFields[key] = current;
      }
    }

    if (Object.keys(changedFields).length === 0) {
      this.toastService.error('No account changes to save');
      return;
    }

    const payload: UpdateCustomerDefaultAccountsPayload = {
      customer_id: customerId,
      ...changedFields,
    };

    this.isSavingAccounts.set(true);
    this.accountForm.disable({ emitEvent: false });
    this.customerService
      .updateCustomerDefaultAccounts(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSavingAccounts.set(false);
          if (response?.status) {
            this.toastService.success(response?.message || 'Default accounts updated successfully');
            for (const [key, val] of Object.entries(changedFields)) {
              this.initialAccountValues.set(key as AccountFieldKey, val);
            }
            this.updateLabelsFromOptions();
            this.isEditingAccounts.set(false);
            this.accountForm.disable({ emitEvent: false });
            this.checkAccountChanges();
          } else {
            this.accountForm.enable({ emitEvent: false });
            this.toastService.error(response?.message || 'Failed to update default accounts');
          }
        },
        error: (error: Error) => {
          this.isSavingAccounts.set(false);
          this.accountForm.enable({ emitEvent: false });
          this.toastService.error(error.message || 'Failed to update default accounts');
        },
      });
  }

  private loadCustomerDefaultAccounts(customerId: number): void {
    this.isAccountsLoading.set(true);
    this.customerService
      .getCustomerDefaultAccounts(customerId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isAccountsLoading.set(false);
          const data = response?.data;
          const isLoaded = Boolean(data?.is_chart_of_accounts_loaded);
          this.isChartOfAccountsLoaded.set(isLoaded);

          if (!isLoaded && this.activeTab() === 'chart-of-accounts') {
            this.activeTab.set('fuel-stations');
          }

          if (data) {
            if (Array.isArray(data.chart_of_accounts)) {
              this.customerAccounts.set(data.chart_of_accounts);
            } else {
              this.customerAccounts.set([]);
            }

            const patchValues: Partial<Record<AccountFieldKey, number | null>> = {};
            for (const key of ACCOUNT_FIELDS) {
              const val = toAccountId(data[key]);
              this.initialAccountValues.set(key, val);
              patchValues[key] = val;
            }

            this.accountForm.patchValue(patchValues, { emitEvent: false });
            if (!this.isEditingAccounts()) {
              this.accountForm.disable({ emitEvent: false });
            }
            this.updateLabelsFromData(data);
            this.checkAccountChanges();
          }
        },
        error: () => {
          this.isAccountsLoading.set(false);
          this.isChartOfAccountsLoaded.set(false);
          if (this.activeTab() === 'chart-of-accounts') {
            this.activeTab.set('fuel-stations');
          }
        },
      });
  }

  private checkAccountChanges(): void {
    const changed = ACCOUNT_FIELDS.some((key) => {
      const current = toAccountId(this.accountForm.get(key)?.value);
      const initial = this.initialAccountValues.get(key) ?? null;
      return current !== initial;
    });

    this.hasAccountChanges.set(changed);
  }

  private updateLabelsFromData(data: CustomerDefaultAccountsData): void {
    const format = (name?: string | null, code?: string | null): string => {
      if (!name) return '';
      return code ? `${code} - ${name}` : name;
    };

    this.salesAccountLabel.set(format(data.default_sales_account_name, data.default_sales_account_code));
    this.purchaseAccountLabel.set(format(data.default_purchase_account_name, data.default_purchase_account_code));
    this.receivableAccountLabel.set(format(data.default_account_receivable_name, data.default_account_receivable_code));
    this.payableAccountLabel.set(format(data.default_account_payable_name, data.default_account_payable_code));
    this.taxReceivedAccountLabel.set(format(data.default_account_tax_received_name, data.default_account_tax_received_code));
    this.taxPaidAccountLabel.set(format(data.default_account_tax_paid_name, data.default_account_tax_paid_code));
    this.paymentAccountLabel.set(format(data.default_payment_account_name, data.default_payment_account_code));
    this.inventoryAccountLabel.set(format(data.default_inventory_account_name, data.default_inventory_account_code));
    this.cogsAccountLabel.set(format(data.default_cogs_account_name, data.default_cogs_account_code));
  }

  private updateLabelsFromOptions(): void {
    const options = this.accountOptions();
    if (options.length === 0) return;

    const findName = (id: number | null): string => {
      if (!id) return '';
      return options.find((opt) => opt.id === id)?.name ?? '';
    };

    const salesId = this.accountForm.controls.default_sales_account_id.value;
    this.salesAccountLabel.set(salesId ? findName(Number(salesId)) : '');

    const purchaseId = this.accountForm.controls.default_purchase_account_id.value;
    this.purchaseAccountLabel.set(purchaseId ? findName(Number(purchaseId)) : '');

    const recId = this.accountForm.controls.default_account_receivable_id.value;
    this.receivableAccountLabel.set(recId ? findName(Number(recId)) : '');

    const payId = this.accountForm.controls.default_account_payable_id.value;
    this.payableAccountLabel.set(payId ? findName(Number(payId)) : '');

    const taxRecId = this.accountForm.controls.default_account_tax_received_id.value;
    this.taxReceivedAccountLabel.set(taxRecId ? findName(Number(taxRecId)) : '');

    const taxPaidId = this.accountForm.controls.default_account_tax_paid_id.value;
    this.taxPaidAccountLabel.set(taxPaidId ? findName(Number(taxPaidId)) : '');

    const paymentId = this.accountForm.controls.default_payment_account_id.value;
    this.paymentAccountLabel.set(paymentId ? findName(Number(paymentId)) : '');

    const invId = this.accountForm.controls.default_inventory_account_id.value;
    this.inventoryAccountLabel.set(invId ? findName(Number(invId)) : '');

    const cogsId = this.accountForm.controls.default_cogs_account_id.value;
    this.cogsAccountLabel.set(cogsId ? findName(Number(cogsId)) : '');
  }

  startEditingReporting(): void {
    this.isEditingReporting.set(true);
    this.reportingForm.enable({ emitEvent: false });
    if (this.reportingStates().length === 0) {
      this.loadReportingStates();
    }
    const currentStateId = Number(this.reportingForm.controls.reporting_state_id.value);
    if (currentStateId && this.reportingCities().length === 0) {
      this.loadReportingCities(currentStateId);
    }
  }

  cancelEditingReporting(): void {
    this.reportingForm.patchValue({
      reporting_company_name: this.initialReportingValues.reporting_company_name,
      reporting_phone: this.initialReportingValues.reporting_phone,
      reporting_email: this.initialReportingValues.reporting_email,
      reporting_gst_number: this.initialReportingValues.reporting_gst_number,
      reporting_vat_number: this.initialReportingValues.reporting_vat_number,
      reporting_cin_number: this.initialReportingValues.reporting_cin_number,
      reporting_theme_color: this.initialReportingValues.reporting_theme_color,
      reporting_label_color: this.initialReportingValues.reporting_label_color,
      reporting_value_color: this.initialReportingValues.reporting_value_color,
      reporting_table_header_color: this.initialReportingValues.reporting_table_header_color,
      reporting_logo: null,
      reporting_watermark_logo: null,
      reporting_street: this.initialReportingValues.reporting_street,
      reporting_state_id: this.initialReportingValues.reporting_state_id,
      reporting_city_id: this.initialReportingValues.reporting_city_id,
      reporting_pincode: this.initialReportingValues.reporting_pincode,
    }, { emitEvent: false });

    this.reportingLogoUrl.set(this.initialReportingValues.reporting_logo_url || null);
    this.reportingWatermarkLogoUrl.set(this.initialReportingValues.reporting_watermark_logo_url || null);
    this.reportingStateLabel.set(this.customer()?.reporting_state_name || '');
    this.reportingCityLabel.set(this.customer()?.reporting_city_name || '');
    this.reportingForm.disable({ emitEvent: false });
    this.isEditingReporting.set(false);
    this.hasReportingChanges.set(false);
  }

  saveReportingChanges(): void {
    const customerId = this.currentCustomerId();
    if (!customerId || this.isSavingReporting()) return;

    const values = this.reportingForm.getRawValue();

    const payload: UpdateUserRequest = {
      id: customerId,
      reporting_company_name: (values.reporting_company_name || '').trim() || null,
      reporting_phone: (values.reporting_phone || '').trim() || null,
      reporting_email: (values.reporting_email || '').trim() || null,
      reporting_gst_number: (values.reporting_gst_number || '').trim() || null,
      reporting_vat_number: (values.reporting_vat_number || '').trim() || null,
      reporting_cin_number: (values.reporting_cin_number || '').trim() || null,
      reporting_theme_color:
        (values.reporting_theme_color || '').trim() || this.reportingColorDefaults.reporting_theme_color,
      reporting_label_color:
        (values.reporting_label_color || '').trim() || this.reportingColorDefaults.reporting_label_color,
      reporting_value_color:
        (values.reporting_value_color || '').trim() || this.reportingColorDefaults.reporting_value_color,
      reporting_table_header_color:
        (values.reporting_table_header_color || '').trim() ||
        this.reportingColorDefaults.reporting_table_header_color,
      reporting_street: (values.reporting_street || '').trim() || null,
      reporting_state_id: values.reporting_state_id ? Number(values.reporting_state_id) : null,
      reporting_city_id: values.reporting_city_id ? Number(values.reporting_city_id) : null,
      reporting_pincode: (values.reporting_pincode || '').trim() || null,
    };

    if (values.reporting_logo && values.reporting_logo.base64_data) {
      payload.reporting_logo = values.reporting_logo;
    }
    if (values.reporting_watermark_logo && values.reporting_watermark_logo.base64_data) {
      payload.reporting_watermark_logo = values.reporting_watermark_logo;
    }

    this.isSavingReporting.set(true);
    this.reportingForm.disable({ emitEvent: false });

    this.usersService.updateUser(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSavingReporting.set(false);
        if (response?.status) {
          this.toastService.success(response?.message || 'Reporting details updated successfully');
          this.isEditingReporting.set(false);
          this.loadCustomer(customerId);
        } else {
          this.reportingForm.enable({ emitEvent: false });
          this.toastService.error(response?.message || 'Failed to update reporting details');
        }
      },
      error: (error: Error) => {
        this.isSavingReporting.set(false);
        this.reportingForm.enable({ emitEvent: false });
        this.toastService.error(error.message || 'Failed to update reporting details');
      },
    });
  }

  onColorPickerChange(event: Event, controlName: ReportingColorControlName): void {
    const input = event.target as HTMLInputElement;
    if (input?.value) {
      this.reportingForm.controls[controlName].setValue(input.value);
    }
  }

  onStateDropdownOpened(): void {
    if (this.reportingStates().length === 0) {
      this.loadReportingStates();
    }
  }

  private checkReportingChanges(): void {
    const values = this.reportingForm.getRawValue();
    const hasDoc = Boolean(values.reporting_logo?.base64_data);
    const hasWatermarkDoc = Boolean(values.reporting_watermark_logo?.base64_data);
    const companyChanged = (values.reporting_company_name || '').trim() !== this.initialReportingValues.reporting_company_name;
    const phoneChanged = (values.reporting_phone || '').trim() !== this.initialReportingValues.reporting_phone;
    const emailChanged = (values.reporting_email || '').trim() !== this.initialReportingValues.reporting_email;
    const gstChanged = (values.reporting_gst_number || '').trim() !== this.initialReportingValues.reporting_gst_number;
    const vatChanged = (values.reporting_vat_number || '').trim() !== this.initialReportingValues.reporting_vat_number;
    const cinChanged = (values.reporting_cin_number || '').trim() !== this.initialReportingValues.reporting_cin_number;
    const colorChanged = (Object.keys(this.reportingColorDefaults) as ReportingColorControlName[]).some(
      (key) => (values[key] || '').trim().toLowerCase() !== this.initialReportingValues[key].toLowerCase(),
    );
    const streetChanged = (values.reporting_street || '').trim() !== this.initialReportingValues.reporting_street;
    const stateChanged = (values.reporting_state_id ? Number(values.reporting_state_id) : null) !== this.initialReportingValues.reporting_state_id;
    const cityChanged = (values.reporting_city_id ? Number(values.reporting_city_id) : null) !== this.initialReportingValues.reporting_city_id;
    const pinChanged = (values.reporting_pincode || '').trim() !== this.initialReportingValues.reporting_pincode;

    this.hasReportingChanges.set(
      hasDoc ||
        hasWatermarkDoc ||
        companyChanged ||
        phoneChanged ||
        emailChanged ||
        gstChanged ||
        vatChanged ||
        cinChanged ||
        colorChanged ||
        streetChanged ||
        stateChanged ||
        cityChanged ||
        pinChanged
    );
  }

  private loadReportingStates(): void {
    if (this.isReportingStatesLoading()) return;
    this.isReportingStatesLoading.set(true);
    this.usersService.getAllStates().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isReportingStatesLoading.set(false);
        const rows = Array.isArray(res.data) ? res.data : [];
        const options: CommonDropdownOption[] = rows
          .map((s) => ({ id: Number(s.id), name: String(s.name || '').trim() }))
          .filter((s) => s.id > 0 && Boolean(s.name));
        this.reportingStates.set(options);

        const currentStateId = Number(this.reportingForm.controls.reporting_state_id.value);
        if (currentStateId) {
          const match = options.find((o) => o.id === currentStateId);
          if (match && !this.reportingStateLabel()) {
            this.reportingStateLabel.set(match.name);
          }
        }
      },
      error: () => {
        this.isReportingStatesLoading.set(false);
      },
    });
  }

  private loadReportingCities(stateId: number): void {
    if (!stateId) return;
    this.isReportingCitiesLoading.set(true);
    this.usersService.getCityDropdown(stateId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isReportingCitiesLoading.set(false);
        const rows = Array.isArray(res.data) ? res.data : [];
        const options: CommonDropdownOption[] = rows
          .map((c) => ({ id: Number(c.id), name: String(c.name || '').trim() }))
          .filter((c) => c.id > 0 && Boolean(c.name));
        this.reportingCities.set(options);

        const currentCityId = Number(this.reportingForm.controls.reporting_city_id.value);
        if (currentCityId) {
          const match = options.find((o) => o.id === currentCityId);
          if (match && !this.reportingCityLabel()) {
            this.reportingCityLabel.set(match.name);
          }
        }
      },
      error: () => {
        this.isReportingCitiesLoading.set(false);
      },
    });
  }

  private populateReportingData(data: MobileUserFormData): void {
    const themeColor = data.reporting_theme_color || this.reportingColorDefaults.reporting_theme_color;
    const labelColor = data.reporting_label_color || this.reportingColorDefaults.reporting_label_color;
    const valueColor = data.reporting_value_color || this.reportingColorDefaults.reporting_value_color;
    const tableHeaderColor =
      data.reporting_table_header_color || this.reportingColorDefaults.reporting_table_header_color;
    const stateId = data.reporting_state_id ? Number(data.reporting_state_id) : null;
    const cityId = data.reporting_city_id ? Number(data.reporting_city_id) : null;
    const logoUrl = data.reporting_logo_url || '';
    const watermarkLogoUrl = data.reporting_watermark_logo_url || '';

    this.initialReportingValues = {
      reporting_company_name: data.reporting_company_name || '',
      reporting_phone: data.reporting_phone || '',
      reporting_email: data.reporting_email || '',
      reporting_gst_number: data.reporting_gst_number || '',
      reporting_vat_number: data.reporting_vat_number || '',
      reporting_cin_number: data.reporting_cin_number || '',
      reporting_theme_color: themeColor,
      reporting_label_color: labelColor,
      reporting_value_color: valueColor,
      reporting_table_header_color: tableHeaderColor,
      reporting_street: data.reporting_street || '',
      reporting_state_id: stateId,
      reporting_city_id: cityId,
      reporting_pincode: data.reporting_pincode || '',
      reporting_logo_url: logoUrl,
      reporting_watermark_logo_url: watermarkLogoUrl,
    };

    this.reportingLogoUrl.set(logoUrl || null);
    this.reportingWatermarkLogoUrl.set(watermarkLogoUrl || null);
    this.reportingStateLabel.set(data.reporting_state_name || '');
    this.reportingCityLabel.set(data.reporting_city_name || '');

    this.reportingForm.patchValue({
      reporting_company_name: data.reporting_company_name || '',
      reporting_phone: data.reporting_phone || '',
      reporting_email: data.reporting_email || '',
      reporting_gst_number: data.reporting_gst_number || '',
      reporting_vat_number: data.reporting_vat_number || '',
      reporting_cin_number: data.reporting_cin_number || '',
      reporting_theme_color: themeColor,
      reporting_label_color: labelColor,
      reporting_value_color: valueColor,
      reporting_table_header_color: tableHeaderColor,
      reporting_logo: null,
      reporting_watermark_logo: null,
      reporting_street: data.reporting_street || '',
      reporting_state_id: stateId,
      reporting_city_id: cityId,
      reporting_pincode: data.reporting_pincode || '',
    }, { emitEvent: false });

    if (!this.isEditingReporting()) {
      this.reportingForm.disable({ emitEvent: false });
    }

    if (stateId) {
      this.loadReportingCities(stateId);
    }
    this.checkReportingChanges();
  }
}
