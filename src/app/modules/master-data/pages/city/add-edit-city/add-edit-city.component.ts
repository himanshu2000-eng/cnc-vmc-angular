import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { DropdownItem } from '../../../../../core/models/common.model';
import { ToastService } from '../../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../../shared/components/common-dropdown/common-dropdown.component';
import { CommonHelperService } from '../../../../../shared/services/common-helper.service';
import { StateService } from '../../states/states.service';
import { CityListItem, CreateCityPayload, UpdateCityPayload } from '../city.model';
import { CityService } from '../city.service';

@Component({
  selector: 'app-add-edit-city',
  standalone: false,
  templateUrl: './add-edit-city.component.html',
  styleUrl: './add-edit-city.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditCityComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly cityService = inject(CityService);
  private readonly stateService = inject(StateService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() city: CityListItem | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);
  readonly isStatesLoading = signal(false);
  readonly statesLoadFailed = signal(false);
  readonly states = signal<DropdownItem[]>([]);

  readonly form = this.formBuilder.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    state_id: [null as number | null],
  });

  readonly selectedStateId = toSignal(this.form.controls.state_id.valueChanges, {
    initialValue: this.form.controls.state_id.value,
  });

  readonly stateOptions = computed<CommonDropdownOption[]>(() =>
    this.states().map((state) => ({ id: state.id, name: state.name })),
  );

  readonly selectedStateLabel = computed(() => {
    const stateId = Number(this.selectedStateId());
    if (!Number.isFinite(stateId) || stateId <= 0) {
      return this.city?.state_id_name?.trim() || '';
    }

    return this.states().find((state) => Number(state.id) === stateId)?.name ?? '';
  });

  get isUpdateMode(): boolean {
    return this.city !== null;
  }

  ngOnInit(): void {
    if (this.city) {
      this.originalData = JSON.parse(JSON.stringify(this.city));
      this.form.reset({
        name: this.city.name,
        state_id: this.city.state_id,
      });
    }

    this.loadStates();
  }

  close(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  retryLoadStates(): void {
    this.loadStates();
  }

  submit(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();

    if (this.isSubmitting()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toastService.error('City name is required');
      return;
    }

    const name = this.form.controls.name.value?.trim() || '';
    if (!name) {
      this.toastService.error('City name is required');
      return;
    }

    if (this.isUpdateMode) {
      const cityId = this.commonHelper.getRecordId(this.city?.id);
      if (cityId === null) {
        this.toastService.error('City ID not found');
        return;
      }

      const updatePayload = this.createUpdatePayload(cityId, name);
      if (!updatePayload) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.saveCity(this.cityService.updateCity(updatePayload), 'update');
      return;
    }

    this.saveCity(this.cityService.createCity(this.createPayload(name)), 'create');
  }

  private saveCity(
    request: ReturnType<CityService['createCity']> | ReturnType<CityService['updateCity']>,
    action: 'create' | 'update',
  ): void {
    this.isSubmitting.set(true);
    request.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);

        if (response.status === false) {
          this.toastService.error(response.message?.trim() || `Failed to ${action} city`);
          return;
        }

        this.toastService.success(response.message?.trim() || `City ${action}d successfully`);
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || `Failed to ${action} city`);
      },
    });
  }

  private loadStates(): void {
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

        this.states.set(this.getValidOptions(response.data));
      },
      error: (error: Error) => {
        this.isStatesLoading.set(false);
        this.statesLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed to load states');
      },
    });
  }

  private createPayload(name: string): CreateCityPayload {
    return {
      name,
      state_id: this.commonHelper.toNullableNumber(this.form.controls.state_id.value),
    };
  }

  private createUpdatePayload(cityId: number, name: string): UpdateCityPayload | null {
    const originalName = String(this.originalData?.name ?? this.city?.name ?? '').trim();
    const isNameChanged = name !== originalName;

    const originalStateId = this.commonHelper.toPositiveNumber(this.originalData?.state_id ?? this.city?.state_id) || null;
    const currentStateId = this.commonHelper.toPositiveNumber(this.form.controls.state_id.value) || null;
    const isStateChanged = currentStateId !== originalStateId;

    if (!isNameChanged && !isStateChanged) {
      return null;
    }

    const payload: UpdateCityPayload = {
      res_id: cityId,
    };

    if (isNameChanged) {
      payload.name = name;
    }

    if (isStateChanged) {
      payload.state_id = currentStateId || 0;
    }

    return payload;
  }

  private getValidOptions(options: DropdownItem[] | null | undefined): DropdownItem[] {
    if (!Array.isArray(options)) return [];

    return options.filter((option) => Number(option.id) > 0 && Boolean(option.name?.trim()));
  }
}
