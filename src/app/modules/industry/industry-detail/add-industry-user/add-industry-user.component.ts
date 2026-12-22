import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { CityApiItem, IdName, StateApiItem } from '../../../../core/models/common.model';
import { IndustryMobileUserRelation } from '../../../../core/models/industry.model';
import { IndustryService } from '../../../../core/services/industry.service';
import { ToastService } from '../../../../core/services/toast.service';
import { extractApiErrorMessage, isApiSuccess } from '../../../../core/utils/api-error.util';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { UsersService } from '../../../users/pages/users-page/users-page.service';

@Component({
  selector: 'app-add-industry-user',
  standalone: false,
  templateUrl: './add-industry-user.component.html',
  styleUrl: './add-industry-user.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddIndustryUserComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly industryService = inject(IndustryService);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() industryId: number;
  @Input() relation: IndustryMobileUserRelation | null = null;

  readonly isSubmitting = signal(false);
  readonly userRoles = signal<IdName[]>([]);
  readonly isRolesLoading = signal(false);
  readonly rolesLoadFailed = signal(false);
  readonly states = signal<StateApiItem[]>([]);
  readonly isStatesLoading = signal(false);
  readonly statesLoadFailed = signal(false);
  readonly cities = signal<CityApiItem[]>([]);
  readonly isCitiesLoading = signal(false);
  readonly citiesLoadFailed = signal(false);
  private readonly formRevision = signal(0);
  private citiesRequestId = 0;

  readonly form = this.formBuilder.group({
    name: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    mobile_number: [''],
    user_role_id: [null as number | null, [Validators.required, Validators.min(1)]],
    state_id: [null as number | null],
    city_id: [null as number | null],
    street: [''],
    is_active: [true],
  });

  readonly isActive = computed(() => {
    this.formRevision();
    return this.form.controls.is_active.value !== false;
  });

  readonly selectedRole = computed(() => {
    this.formRevision();
    const roleId = this.commonHelper.toPositiveNumber(this.form.controls.user_role_id.value);
    if (roleId) {
      const match = this.userRoles().find((role) => role.id === roleId);
      if (match) return match.name;
    }
    return this.relation?.user_role_name ?? '';
  });

  readonly selectedStateLabel = computed(() => {
    this.formRevision();
    const stateId = this.commonHelper.toPositiveNumber(this.form.controls.state_id.value);
    return this.states().find((state) => state.id === stateId)?.name ?? '';
  });

  readonly selectedCityLabel = computed(() => {
    this.formRevision();
    const cityId = this.commonHelper.toPositiveNumber(this.form.controls.city_id.value);
    return this.cities().find((city) => city.id === cityId)?.name ?? '';
  });

  get isUpdateMode(): boolean {
    return Boolean(this.relation);
  }

  ngOnInit(): void {
    this.loadUserRoles();
    this.loadStates();

    if (this.isUpdateMode && this.relation) {
      this.form.controls.email.clearValidators();
      this.form.controls.email.updateValueAndValidity({ emitEvent: false });
      this.form.controls.email.disable({ emitEvent: false });

      this.form.patchValue({
        name: this.relation.mobile_user_name ?? '',
        user_role_id: this.commonHelper.toPositiveNumber(this.relation.user_role_id),
      });
      this.formRevision.update((revision) => revision + 1);

      const userId = this.commonHelper.toPositiveNumber(this.relation.mobile_user_id);
      if (userId !== null) {
        this.loadUserForm(userId);
      }
    }

    this.form.controls.state_id.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((stateId) => {
      this.form.controls.city_id.setValue(null, { emitEvent: false });
      this.cities.set([]);
      if (this.commonHelper.toPositiveNumber(stateId) !== null) {
        this.loadCities(this.commonHelper.toPositiveNumber(stateId));
      }
    });
  }

  onMobileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D+/g, '').slice(0, 10);
    this.form.controls.mobile_number.setValue(digits, { emitEvent: false });
  }

  loadUserRoles(): void {
    if (this.isRolesLoading()) return;

    this.isRolesLoading.set(true);
    this.rolesLoadFailed.set(false);
    const industry_id = this.industryId;
    this.industryService.getIndustryRoleDropdown(industry_id).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isRolesLoading.set(false);
        if (response.status === false) {
          this.rolesLoadFailed.set(true);
          return;
        }

        this.userRoles.set(
          (response.data ?? []).filter((role) => this.isValidId(role.id) && Boolean(role.name?.trim())),
        );
        this.formRevision.update((revision) => revision + 1);
      },
      error: () => {
        this.isRolesLoading.set(false);
        this.rolesLoadFailed.set(true);
      },
    });
  }

  retryLoadUserRoles(): void {
    this.loadUserRoles();
  }

  loadStates(): void {
    if (this.isStatesLoading()) return;

    this.isStatesLoading.set(true);
    this.statesLoadFailed.set(false);
    this.industryService.getStateDropdown().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isStatesLoading.set(false);
        if (response.status === false) {
          this.statesLoadFailed.set(true);
          return;
        }

        this.states.set(
          (response.data ?? []).filter((state) => this.isValidId(state.id) && Boolean(state.name?.trim())),
        );
        this.formRevision.update((revision) => revision + 1);
      },
      error: () => {
        this.isStatesLoading.set(false);
        this.statesLoadFailed.set(true);
      },
    });
  }

  retryLoadStates(): void {
    this.loadStates();
  }

  loadCitiesForSelectedState(): void {
    this.loadCities(this.commonHelper.toPositiveNumber(this.form.controls.state_id.value));
  }

  retryLoadCities(): void {
    this.loadCitiesForSelectedState();
  }

  toggleActiveStatus(): void {
    this.form.controls.is_active.setValue(!this.form.controls.is_active.value);
    this.formRevision.update((revision) => revision + 1);
  }

  close(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  submit(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.isSubmitting() || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.isUpdateMode) {
      this.submitUpdate();
      return;
    }

    this.submitCreate();
  }

  private submitCreate(): void {
    const industryId = Number(this.industryId);
    if (!this.isValidId(industryId)) {
      this.toastService.error('Fuel station ID not found');
      return;
    }

    const formValue = this.form.getRawValue();
    const name = formValue.name?.trim() ?? '';
    const email = formValue.email?.trim() ?? '';
    const userRoleId = this.commonHelper.toPositiveNumber(formValue.user_role_id);
    if (!name || !email || userRoleId === null) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.industryService.createIndustryUser({
      city_id: this.commonHelper.toPositiveNumber(formValue.city_id) || null,
      email,
      industry_id: industryId,
      is_active: formValue.is_active !== false,
      is_dealer: false,
      is_fuel_customer: false,
      is_fuel_vendor: false,
      is_super_user: false,
      mobile_number: this.commonHelper.toNullableText(formValue.mobile_number) ?? '',
      name,
      state_id: this.commonHelper.toPositiveNumber(formValue.state_id) || null,
      street: this.commonHelper.toNullableText(formValue.street) ?? '',
      user_role_id: userRoleId,
    }).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (!isApiSuccess(response)) {
          this.toastService.error(response.message?.trim() || 'Failed to create user');
          return;
        }

        this.toastService.success(response.message?.trim() || 'User created successfully');
        this.activeModal.close(true);
      },
      error: (error: unknown) => {
        this.isSubmitting.set(false);
        this.toastService.error(extractApiErrorMessage(error, 'Failed to create user'));
      },
    });
  }

  private submitUpdate(): void {
    const userId = this.commonHelper.toPositiveNumber(this.relation?.mobile_user_id);
    if (userId === null) {
      this.toastService.error('User ID not found');
      return;
    }

    const formValue = this.form.getRawValue();
    const name = formValue.name?.trim() ?? '';
    if (!name) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.industryService.updateIndustryUser({
      id: userId,
      name,
      mobile_number: this.commonHelper.toNullableText(formValue.mobile_number) ?? '',
      street: this.commonHelper.toNullableText(formValue.street) ?? '',
      city_id: this.commonHelper.toPositiveNumber(formValue.city_id) || 0,
      state_id: this.commonHelper.toPositiveNumber(formValue.state_id) || 0,
      user_role_id: this.commonHelper.toPositiveNumber(formValue.user_role_id) || 0,
      is_active: formValue.is_active !== false,
      is_dealer: false,
      is_fuel_customer: false,
      is_fuel_vendor: false,
      is_super_user: false,
    }).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (!isApiSuccess(response)) {
          this.toastService.error(response.message?.trim() || 'Failed to update user');
          return;
        }

        this.toastService.success(response.message?.trim() || 'User updated successfully');
        this.activeModal.close(true);
      },
      error: (error: unknown) => {
        this.isSubmitting.set(false);
        this.toastService.error(extractApiErrorMessage(error, 'Failed to update user'));
      },
    });
  }

  private loadUserForm(userId: number): void {
    this.usersService.getMobileUserForm(userId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (response.status === false || !response.data) return;

        const data = response.data;
        const stateId = this.commonHelper.toPositiveNumber(data.state_id);
        const cityId = this.commonHelper.toPositiveNumber(data.city_id);

        this.form.patchValue({
          name: data.name ?? this.relation?.mobile_user_name ?? '',
          email: data.email ?? '',
          mobile_number: data.mobile_number ?? '',
          user_role_id: this.commonHelper.toPositiveNumber(data.user_role_id) ?? this.commonHelper.toPositiveNumber(this.relation?.user_role_id),
          state_id: stateId,
          city_id: cityId,
          street: data.street ?? '',
          is_active: data.is_active !== false,
        });

        this.formRevision.update((revision) => revision + 1);
      },
      error: () => { },
    });
  }

  private loadCities(stateId: number | null): void {
    const requestId = ++this.citiesRequestId;
    this.isCitiesLoading.set(true);
    this.citiesLoadFailed.set(false);
    this.industryService.getCityDropdown(stateId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (requestId !== this.citiesRequestId) return;

        this.isCitiesLoading.set(false);
        if (response.status === false) {
          this.citiesLoadFailed.set(true);
          return;
        }

        this.cities.set(
          (response.data ?? []).filter((city) => this.isValidId(city.id) && Boolean(city.name?.trim())),
        );
        this.formRevision.update((revision) => revision + 1);
      },
      error: () => {
        if (requestId !== this.citiesRequestId) return;

        this.isCitiesLoading.set(false);
        this.citiesLoadFailed.set(true);
      },
    });
  }

  private isValidId(value: unknown): boolean {
    const id = Number(value);
    return Number.isFinite(id) && id > 0;
  }
}
