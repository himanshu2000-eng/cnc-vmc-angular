import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { Observable, switchMap, throwError } from 'rxjs';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../core/services/toast.service';
import { CityApiItem, StateApiItem } from '../../../core/models/common.model';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import {
  CreateUserResponse,
  MobileUserFormData,
  UpdateUserRequest,
  UpdateUserResponse,
} from '../../users/pages/users-page/users-page.model';
import { UsersService } from '../../users/pages/users-page/users-page.service';
import { AdminAccountDropdownItem, createCustomerRequest, CustomerFormValues, FuelstationCustomerList } from '../customer.model';
import { CustomerService } from '../customer.service';
import { StateService } from '../../master-data/pages/states/states.service';
import { LogoDocument } from '../../../shared/components/logo-upload/logo-upload.model';

@Component({
  selector: 'app-add-edit-customer',
  standalone: false,
  templateUrl: './add-edit-customer.component.html',
  styleUrl: './add-edit-customer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditCustomerComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly customerService = inject(CustomerService);
  private readonly stateService = inject(StateService);

  @Input() customer: FuelstationCustomerList | null = null;

  readonly customerFormData = signal<MobileUserFormData | null>(null);
  readonly isSubmitting = signal(false);
  readonly states = signal<StateApiItem[]>([]);
  readonly isStatesLoading = signal(false);
  readonly statesLoadFailed = signal(false);
  readonly statesLoaded = signal(false);
  readonly cities = signal<CityApiItem[]>([]);
  readonly isCitiesLoading = signal(false);
  readonly citiesLoadFailed = signal(false);
  readonly citiesLoaded = signal(false);
  private loadedStateIdForCities: number | null = null;
  private isStatesInFlight = false;
  private isCitiesInFlight = false;
  private citiesRequestId = 0;

  readonly accounts = signal<AdminAccountDropdownItem[]>([]);
  readonly isAccountsLoading = signal(false);
  readonly accountsLoadFailed = signal(false);
  readonly accountsLoaded = signal(false);
  private isAccountsInFlight = false;

  readonly receivableAccountLabel = signal<string | null>(null);
  readonly payableAccountLabel = signal<string | null>(null);

  readonly accountOptions = computed<CommonDropdownOption[]>(() =>
    this.accounts().map((acc) => ({
      id: acc.id,
      name: `${acc.code} - ${acc.name}`,
    })),
  );

  readonly form = this.formBuilder.nonNullable.group({
    document: [null as LogoDocument | null],
    name: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    mobile_number: ['', [Validators.pattern(/^\d{10}$/)]],
    street: [''],
    state_id: [null as number | null],
    city_id: [null as number | null],
    account_receivable_id: [null as number | null],
    account_payable_id: [null as number | null],
    credit_limit: [null as number | null, [Validators.required]],
    apply_credit: [true],
  });

  readonly selectedStateLabel = computed(() => {
    return this.customerFormData()?.state_name ?? '';
  });

  readonly selectedCityLabel = computed(() => {
    return this.customerFormData()?.city_name ?? '';
  });

  readonly existingImageUrl = computed(() => {
    return this.customerFormData()?.image_url ?? null;
  });

  ngOnInit(): void {
    this.getStates();
    this.loadAccounts();

    if (this.customer) {
      if (this.customer.account_receivable_name) {
        this.receivableAccountLabel.set(
          this.customer.account_receivable_code
            ? `${this.customer.account_receivable_code} - ${this.customer.account_receivable_name}`
            : this.customer.account_receivable_name,
        );
      }
      if (this.customer.account_payable_name) {
        this.payableAccountLabel.set(
          this.customer.account_payable_code
            ? `${this.customer.account_payable_code} - ${this.customer.account_payable_name}`
            : this.customer.account_payable_name,
        );
      }
      this.form.patchValue({
        account_receivable_id: this.customer.account_receivable_id ?? null,
        account_payable_id: this.customer.account_payable_id ?? null,
      });
      this.form.controls.document.clearValidators();
      this.form.controls.document.updateValueAndValidity({ emitEvent: false });
      this.loadCustomerDetails(Number(this.customer.id));
    } else {
      this.form.controls.document.setValidators([Validators.required]);
      this.form.controls.document.updateValueAndValidity({ emitEvent: false });
      this.syncCreditLimitRequirement();
    }

    this.form.controls.state_id.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((stateId) => {
      const normalized = Number(stateId) || null;
      if (this.loadedStateIdForCities !== normalized) {
        if (this.loadedStateIdForCities !== null) {
          this.form.controls.city_id.setValue(null);
        }
        this.cities.set([]);
        this.citiesLoaded.set(false);
        if (normalized) {
          this.loadCities(normalized);
        }
      }
    });
  }

  close(): void {
    this.activeModal.close();
  }

  onMobileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const mobileNumber = input.value.replace(/\D+/g, '').slice(0, 10);
    this.form.controls.mobile_number.setValue(mobileNumber, { emitEvent: false });
  }

  toggleApplyCredit(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.form.controls.apply_credit.setValue(!this.form.controls.apply_credit.value);
    this.form.controls.apply_credit.markAsDirty();
    this.syncCreditLimitRequirement();
  }

  private syncCreditLimitRequirement(): void {
    const creditLimitControl = this.form.controls.credit_limit;
    if (this.form.controls.apply_credit.value) {
      creditLimitControl.setValidators([Validators.required]);
    } else {
      creditLimitControl.clearValidators();
    }
    creditLimitControl.updateValueAndValidity({ emitEvent: false });
  }

  toggleStateMenu(): void {
    if (!this.statesLoaded() && !this.isStatesLoading()) {
      this.getStates();
    }
  }

  retryLoadStates(): void {
    this.getStates();
  }

  toggleCityMenu(): void {
    const currentStateId = Number(this.form.controls.state_id.value) || null;
    if (currentStateId && (!this.citiesLoaded() || this.loadedStateIdForCities !== currentStateId)) {
      this.loadCities(currentStateId);
    }
  }

  retryLoadCities(): void {
    const currentStateId = Number(this.form.controls.state_id.value) || null;
    this.loadCities(currentStateId);
  }

  toggleAccountMenu(): void {
    if (!this.accountsLoaded() && !this.isAccountsLoading()) {
      this.loadAccounts();
    }
  }

  retryLoadAccounts(): void {
    this.loadAccounts();
  }

  submit(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (this.isSubmitting()) return;

    const values = this.readFormValues();
    if (!this.isFormValid(values)) return;

    if (this.customer) {
      const customerId = Number(this.customer.id);
      if (!Number.isFinite(customerId) || customerId <= 0) {
        this.toastService.error('Customer ID not found');
        return;
      }

      const isDocChanged = Boolean(values.document?.base64_data);

      const orig = this.customerFormData();

      const name = values.name.trim();
      const origName = String(orig?.name ?? '').trim();
      const isNameChanged = name !== origName;

      const mobile = values.mobile_number?.trim() || '';
      const origMobile = String(orig?.mobile_number ?? '').trim();
      const isMobileChanged = mobile !== origMobile;

      const street = values.street?.trim() || '';
      const origStreet = String(orig?.street ?? '').trim();
      const isStreetChanged = street !== origStreet;

      const origCityId = orig?.city_id ? Number(orig.city_id) : null;
      const currentCityId = values.city_id && values.city_id > 0 ? values.city_id : null;
      const isCityChanged = currentCityId !== origCityId;

      const origStateId = orig?.state_id ? Number(orig.state_id) : null;
      const currentStateId = values.state_id && values.state_id > 0 ? values.state_id : null;
      const isStateChanged = currentStateId !== origStateId;

      const origApplyCredit = orig?.apply_credit !== undefined ? Boolean(orig.apply_credit) : true;
      const isApplyCreditChanged = values.apply_credit !== origApplyCredit;

      const currentCreditLimit = values.apply_credit ? (values.credit_limit ?? 0) : 0;
      const origCreditLimit = orig?.credit_limit !== undefined ? (this.toNullableFloat(orig.credit_limit) ?? 0) : 0;
      const originalCreditLimit = origApplyCredit ? origCreditLimit : 0;
      const isCreditLimitChanged = currentCreditLimit !== originalCreditLimit;

      const origReceivableId = orig?.account_receivable_id ? Number(orig.account_receivable_id) : null;
      const currentReceivableId = values.account_receivable_id && values.account_receivable_id > 0 ? values.account_receivable_id : null;
      const isReceivableChanged = currentReceivableId !== origReceivableId;

      const origPayableId = orig?.account_payable_id ? Number(orig.account_payable_id) : null;
      const currentPayableId = values.account_payable_id && values.account_payable_id > 0 ? values.account_payable_id : null;
      const isPayableChanged = currentPayableId !== origPayableId;

      const hasFieldChanges =
        isNameChanged ||
        isMobileChanged ||
        isStreetChanged ||
        isCityChanged ||
        isStateChanged ||
        isApplyCreditChanged ||
        isCreditLimitChanged ||
        isReceivableChanged ||
        isPayableChanged;

      if (!isDocChanged && !hasFieldChanges) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      const payload: UpdateUserRequest = {
        id: customerId,
      };
      if (isNameChanged) payload.name = name;
      if (isMobileChanged) payload.mobile_number = mobile;
      if (isStreetChanged) payload.street = street;
      if (isCityChanged) payload.city_id = currentCityId || 0;
      if (isStateChanged) payload.state_id = currentStateId || 0;
      if (isApplyCreditChanged) payload.apply_credit = values.apply_credit;
      if (isCreditLimitChanged) payload.credit_limit = currentCreditLimit;
      if (isReceivableChanged) payload.account_receivable_id = currentReceivableId;
      if (isPayableChanged) payload.account_payable_id = currentPayableId;

      let updateRequest: Observable<any>;
      if (isDocChanged && hasFieldChanges) {
        updateRequest = this.usersService.adminUpdateMobileUserProfile(
          {
            base64_data: values.document!.base64_data,
            content_type: values.document!.content_type,
            filename: values.document!.filename,
            id: customerId,
          },
          customerId,
        ).pipe(
          switchMap((imageResponse) => {
            if (imageResponse.status === false) {
              return throwError(() => new Error(imageResponse.message?.trim() || 'Failed to update profile image'));
            }
            return this.usersService.updateUser(payload);
          }),
        );
      } else if (isDocChanged) {
        updateRequest = this.usersService.adminUpdateMobileUserProfile(
          {
            base64_data: values.document!.base64_data,
            content_type: values.document!.content_type,
            filename: values.document!.filename,
            id: customerId,
          },
          customerId,
        );
      } else {
        updateRequest = this.usersService.updateUser(payload);
      }

      this.saveCustomer(updateRequest, 'update');
      return;
    }

    const createReq = new createCustomerRequest();
    createReq.document = values.document ?? null;
    createReq.name = values.name;
    createReq.email = values.email;
    createReq.mobile_number = values.mobile_number || '';
    createReq.street = values.street || '';
    createReq.state_id = values.state_id && values.state_id > 0 ? values.state_id : null;
    createReq.city_id = values.city_id && values.city_id > 0 ? values.city_id : null;
    createReq.credit_limit = values.apply_credit ? (values.credit_limit ?? 0) : 0;
    createReq.apply_credit = values.apply_credit;
    createReq.account_receivable_id = values.account_receivable_id && values.account_receivable_id > 0 ? values.account_receivable_id : null;
    createReq.account_payable_id = values.account_payable_id && values.account_payable_id > 0 ? values.account_payable_id : null;

    this.saveCustomer(this.customerService.createCustomer(createReq), 'create');
  }

  private saveCustomer(
    request: Observable<CreateUserResponse | UpdateUserResponse>,
    action: 'create' | 'update',
  ): void {
    this.isSubmitting.set(true);
    request.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.status === false) {
          this.toastService.error(
            response.message?.trim() || `Failed to ${action} customer`,
          );
          return;
        }
        this.toastService.success(
          response.message?.trim() ||
          (action === 'create' ? 'Customer created successfully' : 'Customer updated'),
        );
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || `Failed to ${action} customer`);
      },
    });
  }

  private getStates(): void {
    if (this.isStatesInFlight) return;
    this.isStatesInFlight = true;
    this.isStatesLoading.set(true);
    this.statesLoadFailed.set(false);
    this.stateService.getStateDropdown().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isStatesInFlight = false;
        this.isStatesLoading.set(false);
        if (response.status === false) {
          this.statesLoadFailed.set(true);
          this.toastService.error(response.message?.trim() || 'Failed to load states');
          return;
        }
        const rows = Array.isArray(response.data) ? response.data : [];
        this.states.set(
          rows
            .map((s) => ({ id: Number(s.id), name: String(s.name || '').trim() }))
            .filter((s) => s.id > 0 && Boolean(s.name)),
        );
        this.statesLoaded.set(true);
      },
      error: (error: Error) => {
        this.isStatesInFlight = false;
        this.isStatesLoading.set(false);
        this.statesLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed to load states');
      },
    });
  }

  private loadCities(stateId?: number | null): void {
    const normalizedStateId = stateId ? Number(stateId) : (Number(this.form.controls.state_id.value) || null);
    if (!normalizedStateId) {
      this.cities.set([]);
      this.citiesLoaded.set(false);
      this.loadedStateIdForCities = null;
      return;
    }
    if (this.isCitiesInFlight && this.loadedStateIdForCities === normalizedStateId) return;
    const requestId = ++this.citiesRequestId;
    this.isCitiesInFlight = true;
    this.isCitiesLoading.set(true);
    this.citiesLoadFailed.set(false);
    this.loadedStateIdForCities = normalizedStateId;

    this.usersService.getCityDropdown(normalizedStateId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (requestId !== this.citiesRequestId) return;
        this.isCitiesInFlight = false;
        this.isCitiesLoading.set(false);
        if (response.status === false) {
          this.citiesLoadFailed.set(true);
          this.toastService.error(response.message?.trim() || 'Failed to load cities');
          return;
        }
        const rows = Array.isArray(response.data) ? response.data : [];
        this.cities.set(
          rows
            .map((c) => ({ id: Number(c.id), name: String(c.name || '').trim(), state_id: normalizedStateId }))
            .filter((c) => c.id > 0 && Boolean(c.name)),
        );
        this.citiesLoaded.set(true);
      },
      error: (error: Error) => {
        if (requestId !== this.citiesRequestId) return;
        this.isCitiesInFlight = false;
        this.isCitiesLoading.set(false);
        this.citiesLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed to load cities');
      },
    });
  }

  private readFormValues(): CustomerFormValues {
    const value = this.form.getRawValue();
    return {
      document: value.document ?? null,
      name: value.name.trim(),
      email: value.email.trim(),
      mobile_number: value.mobile_number?.trim(),
      street: value.street?.trim(),
      state_id: value.state_id && value.state_id > 0 ? value.state_id : null,
      city_id: value.city_id && value.city_id > 0 ? value.city_id : null,
      credit_limit: this.toNullableFloat(value.credit_limit),
      apply_credit: Boolean(value.apply_credit),
      account_receivable_id: value.account_receivable_id && value.account_receivable_id > 0 ? value.account_receivable_id : null,
      account_payable_id: value.account_payable_id && value.account_payable_id > 0 ? value.account_payable_id : null,
    };
  }

  private isFormValid(values: CustomerFormValues): boolean {
    if (!this.customer && !values.document) {
      this.form.controls.document.markAsTouched();
      this.toastService.error('Image is required');
      return false;
    }
    if (!values.name) {
      this.form.controls.name.markAsTouched();
      return false;
    }
    if (!values.email || this.form.controls.email.invalid) {
      this.form.controls.email.markAsTouched();
      return false;
    }
    if (values.apply_credit && (values.credit_limit === null || this.form.controls.credit_limit.invalid)) {
      this.form.controls.credit_limit.markAsTouched();
      return false;
    }
    return true;
  }

  private loadAccounts(): void {
    if (this.isAccountsInFlight) return;
    this.isAccountsInFlight = true;
    this.isAccountsLoading.set(true);
    this.accountsLoadFailed.set(false);
    this.customerService.getAccountDropdown().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isAccountsInFlight = false;
        this.isAccountsLoading.set(false);
        if (response.status === false) {
          this.accountsLoadFailed.set(true);
          this.toastService.error(response.message?.trim() || 'Failed to load accounts');
          return;
        }
        const rows = Array.isArray(response.data) ? response.data : [];
        this.accounts.set(
          rows
            .map((a) => ({ ...a, id: Number(a.id) }))
            .filter((a) => a.id > 0 && Boolean(a.name)),
        );
        this.accountsLoaded.set(true);
      },
      error: (error: Error) => {
        this.isAccountsInFlight = false;
        this.isAccountsLoading.set(false);
        this.accountsLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed to load accounts');
      },
    });
  }

  private loadCustomerDetails(customerId: number): void {
    if (!Number.isFinite(customerId) || customerId <= 0) return;

    this.usersService.getMobileUserForm(customerId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (response.status === false || !response.data) return;
        const data = response.data;
        this.customerFormData.set(data);

        const stateId = data.state_id ? Number(data.state_id) : null;
        const cityId = data.city_id ? Number(data.city_id) : null;
        const creditLimit = this.toNullableFloat(data.credit_limit);
        const applyCredit = data.apply_credit !== false;

        if (data.account_receivable_name) {
          this.receivableAccountLabel.set(
            data.account_receivable_code
              ? `${data.account_receivable_code} - ${data.account_receivable_name}`
              : data.account_receivable_name,
          );
        }
        if (data.account_payable_name) {
          this.payableAccountLabel.set(
            data.account_payable_code
              ? `${data.account_payable_code} - ${data.account_payable_name}`
              : data.account_payable_name,
          );
        }

        this.loadedStateIdForCities = stateId;

        this.form.patchValue({
          name: data.name ?? '',
          email: data.email ?? '',
          mobile_number: data.mobile_number ?? '',
          street: data.street ?? '',
          state_id: stateId,
          city_id: cityId,
          credit_limit: creditLimit,
          apply_credit: applyCredit,
          account_receivable_id: data.account_receivable_id ? Number(data.account_receivable_id) : null,
          account_payable_id: data.account_payable_id ? Number(data.account_payable_id) : null,
        });
        this.syncCreditLimitRequirement();

        if (stateId) {
          this.loadCities(stateId);
        }
      },
      error: (error: Error) => {
        this.toastService.error(error.message?.trim() || 'Failed to load customer details');
      },
    });
  }

  private toNullableFloat(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
}
