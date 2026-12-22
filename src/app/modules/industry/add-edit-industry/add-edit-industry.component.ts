import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { CreateIndustryRequest, Industry, UpdateIndustryRequest } from '../../../core/models/industry.model';
import { IndustryService } from '../../../core/services/industry.service';
import { DropdownApiService } from '../../../core/services/dropdown-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { convertLocalTimeToUtc, toLocalTimeInputFromUtc } from '../../../shared/utils/date.util';
import { DropdownItem } from '../../../core/models/common.model';
import { LogoDocument } from '../../../shared/components/logo-upload/logo-upload.model';
import { SubscriptionService } from '../../subscription/subscription.service';

@Component({
  selector: 'app-add-edit-industry',
  standalone: false,
  templateUrl: './add-edit-industry.component.html',
  styleUrl: './add-edit-industry.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditIndustryComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly industryService = inject(IndustryService);
  private readonly dropdownApiService = inject(DropdownApiService);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() industry: Industry | null = null;

  readonly isSubmitting = signal(false);
  readonly isFormLoading = signal(false);
  readonly isCompaniesLoading = signal(false);
  readonly companiesLoadFailed = signal(false);
  readonly companies = signal<DropdownItem[]>([]);
  readonly isCustomersLoading = signal(false);
  readonly customersLoadFailed = signal(false);
  readonly customers = signal<DropdownItem[]>([]);

  readonly isStatesLoading = signal(false);
  readonly statesLoadFailed = signal(false);
  readonly statesLoaded = signal(false);
  readonly states = signal<DropdownItem[]>([]);

  readonly isCitiesLoading = signal(false);
  readonly citiesLoadFailed = signal(false);
  readonly citiesLoaded = signal(false);
  readonly cities = signal<DropdownItem[]>([]);
  readonly existingImageUrl = signal<string | null>(null);

  private statesRequestInFlight = false;
  private citiesRequestInFlight = false;
  private loadedStateIdForCities: number | null | undefined = undefined;
  private originalData: {
    name: string;
    fuel_company_id: number | null;
    street: string;
    state_id: number | null;
    city_id: number | null;
  } | null = null;

  readonly form = this.formBuilder.group({
    document: [null as LogoDocument | null],
    name: ['', Validators.required],
    user_id: [null as number | null],
    fuel_company_id: [null as number | null],
    street: [''],
    state_id: [null as number | null, Validators.required],
    city_id: [null as number | null],
  });

  readonly selectedUserId = toSignal(this.form.controls.user_id.valueChanges, {
    initialValue: this.form.controls.user_id.value,
  });
  readonly selectedFuelCompanyId = toSignal(this.form.controls.fuel_company_id.valueChanges, {
    initialValue: this.form.controls.fuel_company_id.value,
  });
  readonly selectedStateId = toSignal(this.form.controls.state_id.valueChanges, {
    initialValue: this.form.controls.state_id.value,
  });
  readonly selectedCityId = toSignal(this.form.controls.city_id.valueChanges, {
    initialValue: this.form.controls.city_id.value,
  });

  readonly selectedCustomerLabel = computed(() => {
    const userId = Number(this.selectedUserId());
    if (!Number.isFinite(userId) || userId <= 0) return '';
    return this.customers().find((customer) => Number(customer.id) === userId)?.name ?? '';
  });

  readonly selectedFuelCompanyLabel = computed(() => {
    const companyId = Number(this.selectedFuelCompanyId());
    if (!Number.isFinite(companyId) || companyId <= 0) return '';

    return this.companies().find((company) => Number(company.id) === companyId)?.name ?? '';
  });

  readonly selectedStateLabel = computed(() => {
    const id = Number(this.selectedStateId()) || 0;
    if (id <= 0) return '';
    const match = this.states().find((state) => Number(state.id) === id);
    if (match) return match.name;
    return this.industry?.state_name?.trim() || '';
  });

  readonly selectedCityLabel = computed(() => {
    const cityId = Number(this.selectedCityId());
    if (cityId > 0) {
      const match = this.cities().find((city) => Number(city.id) === cityId);
      if (match) return match.name;
    }
    return this.industry?.city_name?.trim() || '';
  });

  get isUpdateMode(): boolean {
    return this.industry !== null;
  }

  ngOnInit(): void {
    this.loadStates();

    if (this.industry) {
      this.form.controls.document.clearValidators();
      this.form.controls.document.updateValueAndValidity({ emitEvent: false });
      this.existingImageUrl.set(this.industry.image_url?.trim() || null);
      const stateId = this.toPositiveNumber(this.industry.state_id);
      const cityId = this.toPositiveNumber(this.industry.city_id);
      this.form.reset({
        document: null,
        name: this.industry.name ?? '',
        fuel_company_id: this.industry.fuel_company_id,
        street: this.industry.street ?? '',
        state_id: stateId,
        city_id: cityId,
      });

      this.originalData = {
        name: (this.industry.name ?? '').trim(),
        fuel_company_id: this.toPositiveNumber(this.industry.fuel_company_id),
        street: (this.industry.street ?? '').trim(),
        state_id: stateId,
        city_id: cityId,
      };

      if (stateId) {
        this.loadCities(stateId);
      }
      this.loadIndustryForm(this.industry.id);
    } else {
      this.form.controls.document.setValidators([Validators.required]);
      this.form.controls.document.updateValueAndValidity({ emitEvent: false });
      this.form.controls.user_id.setValidators([Validators.required]);
      this.form.controls.user_id.updateValueAndValidity({ emitEvent: false });
      this.loadCustomers();
    }

    this.form.controls.state_id.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((stateId) => {
      const normalized = this.toPositiveNumber(stateId);
      if (this.loadedStateIdForCities !== normalized) {
        this.form.controls.city_id.setValue(null);
        this.form.controls.city_id.markAsDirty();
        this.cities.set([]);
        this.citiesLoaded.set(false);
        if (normalized) {
          this.loadCities(normalized);
        }
      }
    });

    this.loadFuelCompanies();
  }

  close(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  retryLoadCustomers(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.loadCustomers();
  }

  retryLoadFuelCompanies(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.loadFuelCompanies();
  }

  toggleStateMenu(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (!this.statesLoaded() && !this.isStatesLoading()) {
      this.loadStates();
    }
  }

  retryLoadStates(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.loadStates();
  }

  toggleCityMenu(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    const stateId = this.toPositiveNumber(this.form.controls.state_id.value);
    if (stateId && (!this.citiesLoaded() || this.loadedStateIdForCities !== stateId)) {
      this.loadCities(stateId);
    }
  }

  retryLoadCities(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.loadCities(this.toPositiveNumber(this.form.controls.state_id.value));
  }

  submit(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (this.isSubmitting() || this.isFormLoading()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      if (!this.isUpdateMode && this.form.controls.document.invalid) {
        this.toastService.error('Image is required');
      }
      return;
    }

    if (this.industry) {
      const updatePayload = this.createUpdatePayload(this.industry.id);
      const modifiedKeys = Object.keys(updatePayload).filter((key) => key !== 'res_id');
      if (modifiedKeys.length === 0) {
        this.toastService.info('No changes detected');
        this.activeModal.dismiss();
        return;
      }

      this.isSubmitting.set(true);
      this.updateIndustry(updatePayload);
    } else {
      const payload = this.readFormValues();
      if (!payload) return;

      if (!payload.document) {
        this.form.controls.document.markAsTouched();
        this.toastService.error('Image is required');
        return;
      }

      this.isSubmitting.set(true);
      this.createIndustry(payload);
    }
  }

  private loadIndustryForm(recordId: number): void {
    if (!Number.isFinite(recordId) || recordId <= 0) return;

    this.isFormLoading.set(true);
    this.industryService.getIndustryForm(recordId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isFormLoading.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to load fuel station form');
          return;
        }

        const formData = response.data;
        if (!formData) {
          return;
        }

        const stateId = this.toPositiveNumber(formData.state_id);
        const cityId = this.toPositiveNumber(formData.city_id);
        const patch: Partial<{
          name: string;
          fuel_company_id: number | null;
          street: string;
          state_id: number | null;
          city_id: number | null;
        }> = {};

        if (formData.name != null) {
          patch.name = String(formData.name).trim();
        }
        if (formData.fuel_company_id != null) {
          const companyId = Number(formData.fuel_company_id);
          patch.fuel_company_id = Number.isFinite(companyId) && companyId > 0 ? companyId : null;
        }
        if (formData.street != null) {
          patch.street = String(formData.street).trim();
        }
        if (formData.state_id !== undefined) {
          patch.state_id = stateId;
        }
        if (formData.city_id !== undefined) {
          patch.city_id = cityId;
        }

        if (formData.image_url != null) {
          const imageUrl = String(formData.image_url).trim();
          this.existingImageUrl.set(imageUrl || null);
        }

        if (Object.keys(patch).length > 0) {
          this.form.patchValue(patch, { emitEvent: false });
        }

        const formValue = this.form.getRawValue();
        this.originalData = {
          name: (formValue.name || '').trim(),
          fuel_company_id: this.toPositiveNumber(formValue.fuel_company_id),
          street: (formValue.street || '').trim(),
          state_id: this.toPositiveNumber(formValue.state_id),
          city_id: this.toPositiveNumber(formValue.city_id),
        };

        if (stateId && this.loadedStateIdForCities !== stateId) {
          this.loadCities(stateId);
        }
      },
      error: (error: Error) => {
        this.isFormLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to load fuel station form');
      },
    });
  }

  private loadCustomers(): void {
    this.isCustomersLoading.set(true);
    this.customersLoadFailed.set(false);
    this.subscriptionService.getMobileUserDropdown({}).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isCustomersLoading.set(false);
        if (response.status === false) {
          this.customersLoadFailed.set(true);
          this.toastService.error(response.message?.trim() || 'Failed to load customers');
          return;
        }

        this.customers.set(
          (Array.isArray(response.data) ? response.data : []).filter(
            (customer) => Number(customer.id) > 0 && Boolean(customer.name?.trim()),
          ),
        );
      },
      error: (error: Error) => {
        this.isCustomersLoading.set(false);
        this.customersLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed to load customers');
      },
    });
  }

  private loadFuelCompanies(): void {
    this.isCompaniesLoading.set(true);
    this.companiesLoadFailed.set(false);
    this.dropdownApiService.getFuelCompanyDropdown().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isCompaniesLoading.set(false);
        if (response.status === false) {
          this.companiesLoadFailed.set(true);
          this.toastService.error(response.message?.trim() || 'Failed to load fuel companies');
          return;
        }

        this.companies.set(
          (Array.isArray(response.data) ? response.data : []).filter(
            (company) => Number(company.id) > 0 && Boolean(company.name?.trim()),
          ),
        );
        this.selectExistingFuelCompany();
      },
      error: (error: Error) => {
        this.isCompaniesLoading.set(false);
        this.companiesLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed to load fuel companies');
      },
    });
  }

  private loadStates(): void {
    if (this.statesRequestInFlight) return;
    this.statesRequestInFlight = true;
    this.isStatesLoading.set(true);
    this.statesLoadFailed.set(false);

    this.industryService.getStateDropdown().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.statesRequestInFlight = false;
        this.isStatesLoading.set(false);
        if (response.status === false) {
          this.statesLoadFailed.set(true);
          return;
        }
        const rows = Array.isArray(response.data) ? response.data : [];
        this.states.set(rows.filter((state) => Number(state.id) > 0 && Boolean(String(state.name).trim())));
        this.statesLoaded.set(true);
      },
      error: () => {
        this.statesRequestInFlight = false;
        this.isStatesLoading.set(false);
        this.statesLoadFailed.set(true);
      },
    });
  }

  private loadCities(stateId?: number | null): void {
    if (this.citiesRequestInFlight) return;
    const normalizedStateId = stateId && stateId > 0 ? stateId : null;
    this.citiesRequestInFlight = true;
    this.isCitiesLoading.set(true);
    this.citiesLoadFailed.set(false);

    this.industryService.getCityDropdown(normalizedStateId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.citiesRequestInFlight = false;
        this.isCitiesLoading.set(false);
        if (response.status === false) {
          this.citiesLoadFailed.set(true);
          return;
        }
        const rows = Array.isArray(response.data) ? response.data : [];
        this.cities.set(rows.filter((city) => Number(city.id) > 0 && Boolean(String(city.name).trim())));
        this.citiesLoaded.set(true);
        this.loadedStateIdForCities = normalizedStateId;

        if (!this.form.controls.city_id.value) {
          const cityName = this.industry?.city_name?.trim();
          if (cityName) {
            const match = rows.find(
              (city) => city.name?.trim().toLowerCase() === cityName.toLowerCase(),
            );
            if (match) {
              this.form.controls.city_id.setValue(Number(match.id));
            }
          }
        }
      },
      error: () => {
        this.citiesRequestInFlight = false;
        this.isCitiesLoading.set(false);
        this.citiesLoadFailed.set(true);
      },
    });
  }

  private selectExistingFuelCompany(): void {
    if (!this.industry || Number(this.form.controls.fuel_company_id.value) > 0) return;

    const stationCompanyId = Number(this.industry.fuel_company_id);
    const stationCompanyName = this.industry.fuel_company_name?.trim().toLocaleLowerCase();
    const matchingCompany =
      this.companies().find((company) => Number(company.id) === stationCompanyId) ??
      this.companies().find(
        (company) => company.name.trim().toLocaleLowerCase() === stationCompanyName,
      );

    if (matchingCompany) {
      this.form.controls.fuel_company_id.setValue(Number(matchingCompany.id));
    }
  }

  private readFormValues(): CreateIndustryRequest | null {
    const value = this.form.getRawValue();
    const name = value.name?.trim() ?? '';
    const fuelCompanyId = this.toPositiveNumber(value.fuel_company_id);
    const stateId = this.toPositiveNumber(value.state_id);

    if (!name || !stateId) {
      this.form.markAllAsTouched();
      return null;
    }

    const userId = this.toPositiveNumber(value.user_id);
    if (!this.isUpdateMode && !userId) {
      this.form.controls.user_id.markAsTouched();
      return null;
    }

    return {
      document: value.document ?? null,
      name,
      user_id: this.isUpdateMode ? undefined : userId ?? undefined,
      fuel_company_id: fuelCompanyId ?? null,
      street: value.street?.trim() || '',
      city_id: this.isUpdateMode ? (this.toPositiveNumber(value.city_id) || 0) : (this.toPositiveNumber(value.city_id) || null),
      state_id: stateId,
    };
  }

  private createIndustry(payload: CreateIndustryRequest): void {
    this.industryService.createIndustry(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to create fuel station');
          return;
        }

        this.toastService.success(
          response.message?.trim() || 'Fuel station created successfully',
        );
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to create fuel station');
      },
    });
  }

  private createUpdatePayload(recordId: number): UpdateIndustryRequest {
    const payload: UpdateIndustryRequest = { res_id: recordId };
    const original = this.originalData;
    const value = this.form.getRawValue();

    if (!original) {
      const full = this.readFormValues();
      return {
        ...full,
        res_id: recordId,
      };
    }

    if (value.document) {
      payload.document = value.document;
    }

    const currentName = (value.name || '').trim();
    if (currentName !== original.name) {
      payload.name = currentName;
    }

    const currentCompanyId = this.toPositiveNumber(value.fuel_company_id);
    if (currentCompanyId !== original.fuel_company_id) {
      payload.fuel_company_id = currentCompanyId;
    }

    const currentStreet = (value.street || '').trim();
    if (currentStreet !== original.street) {
      payload.street = currentStreet;
    }

    const currentStateId = this.toPositiveNumber(value.state_id);
    if (currentStateId !== original.state_id) {
      payload.state_id = currentStateId;
    }

    const currentCityId = this.toPositiveNumber(value.city_id);
    if (currentCityId !== original.city_id) {
      payload.city_id = currentCityId || 0;
    }

    return payload;
  }

  private updateIndustry(updatePayload: UpdateIndustryRequest): void {
    if (!Number.isFinite(updatePayload.res_id) || updatePayload.res_id <= 0) {
      this.isSubmitting.set(false);
      this.toastService.error('Fuel station ID not found');
      return;
    }

    this.industryService.updateIndustry(updatePayload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to update fuel station');
          return;
        }

        this.toastService.success(
          response.message?.trim() || 'Fuel station updated successfully',
        );
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to update fuel station');
      },
    });
  }

  private toPositiveNumber(value: unknown): number | null {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
}
