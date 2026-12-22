import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { DropdownItem } from '../../../../../core/models/common.model';
import { ToastService } from '../../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../../shared/components/common-dropdown/common-dropdown.component';
import { CommonHelperService } from '../../../../../shared/services/common-helper.service';
import { CountryService } from '../../country/country.service';
import { CreateStatePayload, StateListItem, UpdateStatePayload } from '../states.model';
import { StateService } from '../states.service';

@Component({
  selector: 'app-add-edit-states',
  standalone: false,
  templateUrl: './add-edit-states.component.html',
  styleUrl: './add-edit-states.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditStatesComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly stateService = inject(StateService);
  private readonly countryService = inject(CountryService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() state: StateListItem | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);
  readonly isCountriesLoading = signal(false);
  readonly countriesLoadFailed = signal(false);
  readonly countries = signal<DropdownItem[]>([]);

  readonly form = this.formBuilder.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    country_id: [null as number | null, [Validators.required]],
  });

  readonly selectedCountryId = toSignal(this.form.controls.country_id.valueChanges, {
    initialValue: this.form.controls.country_id.value,
  });

  readonly countryOptions = computed<CommonDropdownOption[]>(() =>
    this.countries().map((country) => ({ id: country.id, name: country.name })),
  );

  readonly selectedCountryLabel = computed(() => {
    const countryId = Number(this.selectedCountryId());
    if (!Number.isFinite(countryId) || countryId <= 0) {
      return this.state?.country_id_name?.trim() || '';
    }

    return this.countries().find((country) => Number(country.id) === countryId)?.name ?? '';
  });

  get isUpdateMode(): boolean {
    return this.state !== null;
  }

  ngOnInit(): void {
    if (this.state) {
      this.originalData = JSON.parse(JSON.stringify(this.state));
      this.form.reset({
        name: this.state.name,
        country_id: this.state.country_id,
      });
    }

    this.loadCountries();
  }

  close(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  retryLoadCountries(): void {
    this.loadCountries();
  }

  submit(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();

    if (this.isSubmitting()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      if (this.form.controls.name.invalid) {
        this.toastService.error('State name is required');
      } else if (this.form.controls.country_id.invalid) {
        this.toastService.error('Country is required');
      }
      return;
    }

    const name = this.form.controls.name.value?.trim() || '';
    if (!name) {
      this.toastService.error('State name is required');
      return;
    }

    const countryId = this.commonHelper.toPositiveNumber(this.form.controls.country_id.value);
    if (!countryId) {
      this.toastService.error('Country is required');
      return;
    }

    if (this.isUpdateMode) {
      const stateId = this.commonHelper.getRecordId(this.state?.id);
      if (stateId === null) {
        this.toastService.error('State ID not found');
        return;
      }

      const updatePayload = this.createUpdatePayload(stateId, name, countryId);
      if (!updatePayload) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.saveState(
        this.stateService.updateState(updatePayload),
        'update',
      );
      return;
    }

    this.saveState(this.stateService.createState(this.createPayload(name, countryId)), 'create');
  }

  private saveState(
    request: ReturnType<StateService['createState']> | ReturnType<StateService['updateState']>,
    action: 'create' | 'update',
  ): void {
    this.isSubmitting.set(true);
    request.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);

        if (response.status === false) {
          this.toastService.error(response.message?.trim() || `Failed to ${action} state`);
          return;
        }

        this.toastService.success(response.message?.trim() || `State ${action}d successfully`);
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || `Failed to ${action} state`);
      },
    });
  }

  private loadCountries(): void {
    this.isCountriesLoading.set(true);
    this.countriesLoadFailed.set(false);
    this.countryService.getCountryDropdown().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isCountriesLoading.set(false);

        if (response.status === false) {
          this.countriesLoadFailed.set(true);
          this.toastService.error(response.message?.trim() || 'Failed to load countries');
          return;
        }

        this.countries.set(this.getValidOptions(response.data));
      },
      error: (error: Error) => {
        this.isCountriesLoading.set(false);
        this.countriesLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed to load countries');
      },
    });
  }

  private createPayload(name: string, countryId: number): CreateStatePayload {
    return {
      name,
      country_id: countryId,
    };
  }

  private createUpdatePayload(stateId: number, name: string, countryId: number): UpdateStatePayload | null {
    const originalName = String(this.originalData?.name ?? this.state?.name ?? '').trim();
    const isNameChanged = name !== originalName;

    const originalCountryId = this.commonHelper.toPositiveNumber(this.originalData?.country_id ?? this.state?.country_id) || null;
    const isCountryChanged = countryId !== originalCountryId;

    if (!isNameChanged && !isCountryChanged) {
      return null;
    }

    const payload: UpdateStatePayload = {
      res_id: stateId,
    };

    if (isNameChanged) {
      payload.name = name;
    }

    if (isCountryChanged) {
      payload.country_id = countryId;
    }

    return payload;
  }

  private getValidOptions(options: DropdownItem[] | null | undefined): DropdownItem[] {
    if (!Array.isArray(options)) return [];

    return options.filter((option) => Number(option.id) > 0 && Boolean(option.name?.trim()));
  }
}
