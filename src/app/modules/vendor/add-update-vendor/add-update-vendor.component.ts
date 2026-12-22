import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { Observable, switchMap, throwError } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { CityListItem } from '../../master-data/pages/city/city.model';
import { CityService } from '../../master-data/pages/city/city.service';
import { StateApiItem } from '../../../core/models/common.model';
import { UsersService } from '../../users/pages/users-page/users-page.service';
import { UpdateUserRequest } from '../../users/pages/users-page/users-page.model';
import { StateService } from '../../master-data/pages/states/states.service';
import { CreateVendorRequest, VendorListItem, AdminAccountDropdownItem } from '../vendor.model';
import { VendorService } from '../vendor.service';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { LogoDocument } from '../../../shared/components/logo-upload/logo-upload.model';

@Component({
  selector: 'app-add-update-vendor',
  standalone: false,
  templateUrl: './add-update-vendor.component.html',
  styleUrl: './add-update-vendor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddUpdateVendorComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly vendorService = inject(VendorService);
  private readonly usersService = inject(UsersService);
  private readonly stateService = inject(StateService);
  private readonly cityService = inject(CityService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() vendor: VendorListItem | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);
  readonly states = signal<StateApiItem[]>([]);
  readonly cities = signal<CityListItem[]>([]);
  readonly isStatesLoading = signal(false);
  readonly isCitiesLoading = signal(false);
  readonly statesLoadFailed = signal(false);
  readonly citiesLoadFailed = signal(false);

  readonly accounts = signal<AdminAccountDropdownItem[]>([]);
  readonly isAccountsLoading = signal(false);
  readonly accountsLoadFailed = signal(false);
  readonly accountsLoaded = signal(false);
  private isAccountsInFlight = false;

  readonly stateLabel = signal<string | null>(null);
  readonly cityLabel = signal<string | null>(null);
  readonly receivableAccountLabel = signal<string | null>(null);
  readonly payableAccountLabel = signal<string | null>(null);

  readonly form = this.formBuilder.group({
    document: [null as LogoDocument | null],
    name: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    mobile_number: ['', [Validators.pattern(/^\d{10}$/)]],
    street: [''],
    state_id: [null as number | null],
    city_id: [null as number | null],
    account_receivable_id: [null as number | null],
    account_payable_id: [null as number | null],
  });

  readonly stateOptions = computed<CommonDropdownOption[]>(() =>
    this.states().map((state) => ({ id: state.id, name: state.name })),
  );
  readonly cityOptions = computed<CommonDropdownOption[]>(() =>
    this.cities().map((city) => ({ id: city.id, name: city.name })),
  );
  readonly accountOptions = computed<CommonDropdownOption[]>(() =>
    this.accounts().map((acc) => ({
      id: acc.id,
      name: `${acc.code} - ${acc.name}`,
    })),
  );

  ngOnInit(): void {
    this.loadAccounts();
    this.loadStates();

    if (this.vendor) {
      this.originalData = JSON.parse(JSON.stringify(this.vendor));
      this.form.controls.document.clearValidators();
      this.form.controls.document.updateValueAndValidity({ emitEvent: false });
      this.form.reset({
        document: null,
        name: this.vendor.name || '',
        email: this.vendor.email || '',
        mobile_number: this.vendor.mobile_number || '',
        street: this.vendor.street || '',
        state_id: this.commonHelper.toPositiveNumber(this.vendor.state_id),
        city_id: this.commonHelper.toPositiveNumber(this.vendor.city_id),
        account_receivable_id: this.commonHelper.toPositiveNumber(this.vendor.account_receivable_id),
        account_payable_id: this.commonHelper.toPositiveNumber(this.vendor.account_payable_id),
      });
      this.stateLabel.set(this.vendor.state_name || null);
      this.cityLabel.set(this.vendor.city_name || null);
      this.setAccountLabel('receivable', this.vendor.account_receivable_code, this.vendor.account_receivable_name);
      this.setAccountLabel('payable', this.vendor.account_payable_code, this.vendor.account_payable_name);

      const vendorId = this.commonHelper.toPositiveNumber(this.vendor.id);
      if (vendorId !== null) this.loadVendorDetails(vendorId);
      if (this.form.controls.state_id.value) this.loadCities();
    } else {
      this.form.controls.document.setValidators([Validators.required]);
      this.form.controls.document.updateValueAndValidity({ emitEvent: false });
    }

    this.form.controls.state_id.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((stateId) => {
      this.form.controls.city_id.setValue(null);
      this.cityLabel.set(null);
      this.cities.set([]);
      this.citiesLoadFailed.set(false);
      if (this.commonHelper.toPositiveNumber(stateId) !== null) this.loadCities();
    });
  }

  close(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  onMobileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const mobileNumber = input.value.replace(/\D+/g, '').slice(0, 10);
    this.form.controls.mobile_number.setValue(mobileNumber, { emitEvent: false });
  }

  loadStates(): void {
    this.isStatesLoading.set(true);
    this.statesLoadFailed.set(false);
    this.stateService.getStateDropdown().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isStatesLoading.set(false);
        if (response.status === false) {
          this.statesLoadFailed.set(true);
          this.toastService.error(response.message?.trim() || 'Failed to load states');
          return;
        }

        const states = Array.isArray(response.data) ? response.data : [];
        this.states.set(
          states.filter((state): state is StateApiItem => Number(state.id) > 0 && Boolean(state.name?.trim())),
        );
      },
      error: (error: Error) => {
        this.isStatesLoading.set(false);
        this.statesLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed to load states');
      },
    });
  }

  loadCities(): void {
    const stateId = this.commonHelper.toPositiveNumber(this.form.controls.state_id.value);
    if (stateId === null) return;

    this.isCitiesLoading.set(true);
    this.citiesLoadFailed.set(false);
    this.cityService.getCityList({ page: 1, limit: 1000, state_id: stateId }).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isCitiesLoading.set(false);
        if (response.status === false) {
          this.citiesLoadFailed.set(true);
          this.toastService.error(response.message?.trim() || 'Failed to load cities');
          return;
        }

        const cities = Array.isArray(response.data) ? response.data : [];
        this.cities.set(cities.filter((city) => Number(city.id) > 0 && Boolean(city.name?.trim())));
      },
      error: (error: Error) => {
        this.isCitiesLoading.set(false);
        this.citiesLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed to load cities');
      },
    });
  }

  toggleAccountMenu(): void {
    if (!this.accountsLoaded() && !this.isAccountsLoading()) {
      this.loadAccounts();
    }
  }

  retryLoadAccounts(): void {
    this.loadAccounts();
  }

  loadAccounts(): void {
    if (this.isAccountsInFlight) return;
    this.isAccountsInFlight = true;
    this.isAccountsLoading.set(true);
    this.accountsLoadFailed.set(false);
    this.vendorService.getAccountDropdown().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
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

  private loadVendorDetails(vendorId: number): void {
    this.usersService.getMobileUserForm(vendorId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (response.status === false || !response.data) return;

        const data = response.data;
        const stateId = this.commonHelper.toPositiveNumber(data.state_id);
        const cityId = this.commonHelper.toPositiveNumber(data.city_id);

        this.originalData = { ...this.originalData, ...data };
        this.stateLabel.set(data.state_name || null);
        this.cityLabel.set(data.city_name || null);
        this.setAccountLabel('receivable', data.account_receivable_code, data.account_receivable_name);
        this.setAccountLabel('payable', data.account_payable_code, data.account_payable_name);

        this.form.patchValue(
          {
            name: data.name || '',
            email: data.email || '',
            mobile_number: data.mobile_number || '',
            street: data.street || '',
            state_id: stateId,
            city_id: cityId,
            account_receivable_id: this.commonHelper.toPositiveNumber(data.account_receivable_id),
            account_payable_id: this.commonHelper.toPositiveNumber(data.account_payable_id),
          },
          { emitEvent: false },
        );

        if (stateId !== null) this.loadCities();
      },
      error: () => {},
    });
  }

  private setAccountLabel(
    type: 'receivable' | 'payable',
    code?: string | null,
    name?: string | null,
  ): void {
    if (!name) return;
    const label = code ? `${code} - ${name}` : name;
    if (type === 'receivable') this.receivableAccountLabel.set(label);
    else this.payableAccountLabel.set(label);
  }

  submit(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (this.isSubmitting()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.vendor) {
      this.updateVendor(this.vendor);
      return;
    }

    const payload = this.createPayload();
    if (!payload) return;

    this.isSubmitting.set(true);
    this.vendorService.createVendor(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to create vendor');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Vendor created successfully');
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to create vendor');
      },
    });
  }

  private createPayload(): CreateVendorRequest | null {
    const stateId = this.commonHelper.toPositiveNumber(this.form.controls.state_id.value);
    const cityId = this.commonHelper.toPositiveNumber(this.form.controls.city_id.value);
    const receivableId = this.commonHelper.toPositiveNumber(this.form.controls.account_receivable_id.value);
    const payableId = this.commonHelper.toPositiveNumber(this.form.controls.account_payable_id.value);
    const values = this.form.getRawValue();
    return {
      document: values.document ?? null,
      city_id: cityId || null,
      email: values.email?.trim() || '',
      mobile_number: values.mobile_number?.trim() || '',
      name: values.name?.trim() || '',
      state_id: stateId || null,
      street: values.street?.trim() || '',
      account_receivable_id: receivableId || null,
      account_payable_id: payableId || null,
    };
  }

  private updateVendor(vendor: VendorListItem): void {
    const vendorId = this.commonHelper.toPositiveNumber(vendor.id);
    if (vendorId === null) {
      this.toastService.error('Vendor ID not found');
      return;
    }

    const values = this.form.getRawValue();
    const document = values.document ?? null;
    const isDocChanged = Boolean(document?.base64_data);

    const name = values.name?.trim() || '';
    const origName = String(this.originalData?.name ?? vendor.name ?? '').trim();
    const isNameChanged = name !== origName;

    const mobile = values.mobile_number?.trim() || '';
    const origMobile = String(this.originalData?.mobile_number ?? vendor.mobile_number ?? '').trim();
    const isMobileChanged = mobile !== origMobile;

    const street = values.street?.trim() || '';
    const origStreet = String(this.originalData?.street ?? vendor.street ?? '').trim();
    const isStreetChanged = street !== origStreet;

    const origCityId = this.commonHelper.toPositiveNumber(this.originalData?.city_id ?? vendor.city_id) || null;
    const currentCityId = this.commonHelper.toPositiveNumber(values.city_id) || null;
    const isCityChanged = currentCityId !== origCityId;

    const origStateId = this.commonHelper.toPositiveNumber(this.originalData?.state_id ?? vendor.state_id) || null;
    const currentStateId = this.commonHelper.toPositiveNumber(values.state_id) || null;
    const isStateChanged = currentStateId !== origStateId;

    const origReceivableId = this.commonHelper.toPositiveNumber(this.originalData?.account_receivable_id ?? vendor.account_receivable_id) || null;
    const currentReceivableId = this.commonHelper.toPositiveNumber(values.account_receivable_id) || null;
    const isReceivableChanged = currentReceivableId !== origReceivableId;

    const origPayableId = this.commonHelper.toPositiveNumber(this.originalData?.account_payable_id ?? vendor.account_payable_id) || null;
    const currentPayableId = this.commonHelper.toPositiveNumber(values.account_payable_id) || null;
    const isPayableChanged = currentPayableId !== origPayableId;

    const hasFieldChanges =
      isNameChanged ||
      isMobileChanged ||
      isStreetChanged ||
      isCityChanged ||
      isStateChanged ||
      isReceivableChanged ||
      isPayableChanged;

    if (!isDocChanged && !hasFieldChanges) {
      this.toastService.info('No changes detected');
      this.activeModal.close(false);
      return;
    }

    const updatePayload: UpdateUserRequest = {
      id: vendorId,
    };
    if (isNameChanged) updatePayload.name = name;
    if (isMobileChanged) updatePayload.mobile_number = mobile;
    if (isStreetChanged) updatePayload.street = street;
    if (isCityChanged) updatePayload.city_id = currentCityId || 0;
    if (isStateChanged) updatePayload.state_id = currentStateId || 0;
    if (isReceivableChanged) updatePayload.account_receivable_id = currentReceivableId;
    if (isPayableChanged) updatePayload.account_payable_id = currentPayableId;

    let updateRequest: Observable<any>;
    if (isDocChanged && hasFieldChanges) {
      updateRequest = this.usersService.adminUpdateMobileUserProfile(
        {
          base64_data: document.base64_data,
          content_type: document.content_type,
          filename: document.filename,
          id: vendorId,
        },
        vendorId,
      ).pipe(
        switchMap((imageResponse) => {
          if (imageResponse.status === false) {
            return throwError(() => new Error(imageResponse.message?.trim() || 'Failed to update profile image'));
          }
          return this.usersService.updateUser(updatePayload);
        }),
      );
    } else if (isDocChanged) {
      updateRequest = this.usersService.adminUpdateMobileUserProfile(
        {
          base64_data: document.base64_data,
          content_type: document.content_type,
          filename: document.filename,
          id: vendorId,
        },
        vendorId,
      );
    } else {
      updateRequest = this.usersService.updateUser(updatePayload);
    }

    this.isSubmitting.set(true);
    updateRequest.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to update vendor');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Vendor updated successfully');
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to update vendor');
      },
    });
  }

}
