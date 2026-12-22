import {
  ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { Observable, of, switchMap, throwError } from 'rxjs';
import { take } from 'rxjs/operators';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { CityApiItem, IdName, StateApiItem } from '../../../../../core/models/common.model';
import {
  CreateUserResponse,
  StationUserListItem,
  UpdateMobileUserProfileRequest,
  UpdateUserRequest,
  UpdateUserResponse,
} from '../users-page.model';
import { UsersService } from '../users-page.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { LogoDocument } from '../../../../../shared/components/logo-upload/logo-upload.model';

@Component({
  selector: 'app-add-edit-user',
  templateUrl: './add-edit-user.component.html',
  styleUrl: './add-edit-user.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditUserComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly fb = inject(FormBuilder);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() user: StationUserListItem | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);

  readonly userRoles = signal<IdName[]>([]);
  readonly isRolesLoading = signal(false);
  readonly rolesLoadFailed = signal(false);
  readonly rolesLoaded = signal(false);

  readonly states = signal<StateApiItem[]>([]);
  readonly isStatesLoading = signal(false);
  readonly statesLoadFailed = signal(false);
  readonly statesLoaded = signal(false);

  readonly cities = signal<CityApiItem[]>([]);
  readonly isCitiesLoading = signal(false);
  readonly citiesLoadFailed = signal(false);
  readonly citiesLoaded = signal(false);

  private readonly formRevision = signal(0);

  private rolesRequestInFlight = false;
  private statesRequestInFlight = false;
  private citiesRequestInFlight = false;

  readonly form = this.fb.nonNullable.group({
    document: [null as LogoDocument | null],
    name: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    mobile_number: [''],
    industry_id: [null as number | null],
    user_role_id: [null as number | null, [Validators.required, Validators.min(1)]],
    street: [''],
    state_id: [null as number | null],
    city_id: [null as number | null],
    is_active: [true],
    is_dealer: [false],
    is_fuel_customer: [false],
    is_fuel_vendor: [false],
    is_super_user: [false],
  });

  get isUpdateMode(): boolean {
    return !!this.user;
  }

  get isEditMode(): boolean {
    return this.isUpdateMode;
  }

  readonly isUpdateDirty = computed(() => {
    this.formRevision();
    if (!this.user) return false;
    const formValue = this.form.getRawValue();
    const imageChanged = formValue.document !== null;
    return (
      imageChanged ||
      (formValue.name || '').trim() !== (this.user.name || '').trim() ||
      (formValue.email || '').trim() !== (this.user.email || '').trim() ||
      (formValue.mobile_number || '').trim() !== (this.user.mobile_number || '').trim() ||
      this.hasRoleChanged() ||
      Boolean(formValue.is_active) !== Boolean(this.user.is_active) ||
      Number(formValue.state_id) !== Number(this.user.state_id) ||
      Number(formValue.city_id) !== Number(this.user.city_id) ||
      (formValue.street || '').trim() !== (this.user.street || '').trim()
    );
  });

  readonly isActive = computed(() => {
    this.formRevision();
    return this.form.controls.is_active.value;
  });

  readonly selectedRole = computed(() => {
    this.formRevision();
    const roleId = Number(this.form.controls.user_role_id.value);
    if (roleId > 0) {
      const match = this.userRoles().find((r) => Number(r.id) === roleId);
      if (match) return match.name || '';
    }
    return this.user?.role || '';
  });

  readonly selectedStateLabel = computed(() => {
    this.formRevision();
    const id = Number(this.form.controls.state_id.value) || 0;
    if (id <= 0) return '';
    const match = this.states().find((s) => Number(s.id) === id);
    if (match) return match.name;
    return `State #${id}`;
  });

  readonly selectedCityLabel = computed(() => {
    this.formRevision();
    const cityId = Number(this.form.controls.city_id.value);
    if (cityId > 0) {
      const match = this.cities().find((c) => Number(c.id) === cityId);
      if (match) return match.name;
    }
    return this.user?.city_name || this.user?.city || '';
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.formRevision.update((r) => r + 1);
    });
  }

  private loadedStateIdForCities: number | null | undefined = undefined;

  ngOnInit(): void {
    this.loadUserRoles();
    this.loadStates();

    if (this.user) {
      this.originalData = JSON.parse(JSON.stringify(this.user));
      this.form.controls.document.clearValidators();
      this.form.controls.document.updateValueAndValidity({ emitEvent: false });
      this.form.controls.user_role_id.clearValidators();
      this.form.controls.user_role_id.updateValueAndValidity({ emitEvent: false });
      this.loadUserForm(Number(this.user.id));
    } else {
      this.form.controls.document.setValidators([Validators.required]);
      this.form.controls.document.updateValueAndValidity({ emitEvent: false });
    }

    this.form.controls.state_id.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((stateId) => {
      const normalized = Number(stateId) || null;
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
  }

  private loadUserForm(userId: number): void {
    this.usersService.getMobileUserForm(userId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe((response) => {
      const data = response.data;
      if (!data) return;

      this.form.reset({
        document: null,
        name: data.name ?? '',
        email: data.email ?? '',
        mobile_number: data.mobile_number ?? '',
        industry_id: null,
        user_role_id: data.user_role_id || null,
        street: data.street ?? '',
        state_id: data.state_id || null,
        city_id: data.city_id || null,
        is_active: data.is_active,
        is_dealer: false,
        is_fuel_customer: false,
        is_fuel_vendor: false,
        is_super_user: false,
      }, { emitEvent: false });
      if (data.state_id) {
        this.loadCities(data.state_id);
      }
      this.formRevision.update((r) => r + 1);
    });
  }

  onMobileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D+/g, '').slice(0, 10);
    this.form.controls.mobile_number.setValue(digits, { emitEvent: false });
  }

  private loadUserRoles(): void {
    if (this.rolesRequestInFlight) return;
    this.rolesRequestInFlight = true;
    this.isRolesLoading.set(true);
    this.rolesLoadFailed.set(false);

    this.usersService.getUserRoleDropdownList().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.rolesRequestInFlight = false;
        this.isRolesLoading.set(false);
        if (response.status === false) {
          this.rolesLoadFailed.set(true);
          return;
        }
        const rows = Array.isArray(response.data) ? response.data : [];
        const validRoles = rows.filter((role) => Number(role.id) > 0 && String(role.name).trim());
        this.userRoles.set(validRoles);
        this.rolesLoaded.set(true);

        if (this.user && !this.form.controls.user_role_id.value) {
          const roleName = String(this.user.role || '').trim().toLowerCase();
          const match = validRoles.find(
            (r) => Number(r.id) === Number(this.user?.user_role_id) ||
                   (roleName && r.name.trim().toLowerCase() === roleName),
          );
          if (match) {
            this.form.controls.user_role_id.setValue(Number(match.id), { emitEvent: false });
          }
        }
        this.formRevision.update((r) => r + 1);
      },
      error: () => {
        this.rolesRequestInFlight = false;
        this.isRolesLoading.set(false);
        this.rolesLoadFailed.set(true);
      },
    });
  }

  retryLoadUserRoles(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.loadUserRoles();
  }

  private loadStates(): void {
    if (this.statesRequestInFlight) return;
    this.statesRequestInFlight = true;
    this.isStatesLoading.set(true);
    this.statesLoadFailed.set(false);

    this.usersService.getAllStates().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.statesRequestInFlight = false;
        this.isStatesLoading.set(false);
        if (response.status === false) {
          this.statesLoadFailed.set(true);
          return;
        }
        const rows = Array.isArray(response.data) ? response.data : [];
        this.states.set(rows.filter((state) => Number(state.id) > 0 && String(state.name).trim()));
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

    this.usersService.getCityDropdown(normalizedStateId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.citiesRequestInFlight = false;
        this.isCitiesLoading.set(false);
        if (response.status === false) {
          this.citiesLoadFailed.set(true);
          return;
        }
        const rows = Array.isArray(response.data) ? response.data : [];
        this.cities.set(rows.filter((city) => Number(city.id) > 0 && String(city.name).trim()));
        this.citiesLoaded.set(true);
        this.loadedStateIdForCities = normalizedStateId;

        if (!this.form.controls.city_id.value) {
          const cityName = this.user?.city_name || this.user?.city;
          if (cityName) {
            const match = rows.find(
              (c) =>
                c.name &&
                String(c.name).trim().toLowerCase() === String(cityName).trim().toLowerCase(),
            );
            if (match) {
              this.form.controls.city_id.setValue(Number(match.id));
            }
          }
        }
        this.formRevision.update((r) => r + 1);
      },
      error: () => {
        this.citiesRequestInFlight = false;
        this.isCitiesLoading.set(false);
        this.citiesLoadFailed.set(true);
      },
    });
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
    const stateId = Number(this.form.controls.state_id.value) || null;
    if (stateId && (!this.citiesLoaded() || this.loadedStateIdForCities !== stateId)) {
      this.loadCities(stateId);
    }
  }

  retryLoadCities(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    const stateId = Number(this.form.controls.state_id.value) || null;
    this.loadCities(stateId);
  }

  toggleRoleMenu(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (!this.rolesLoaded() && !this.isRolesLoading()) {
      this.loadUserRoles();
    }
  }

  toggleActiveStatus(): void {
    this.form.controls.is_active.setValue(!this.form.controls.is_active.value);
    this.form.controls.is_active.markAsDirty();
    this.formRevision.update((r) => r + 1);
  }

  close(): void {
    if (this.isSubmitting()) return;
    this.activeModal.dismiss();
  }

  submit(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (this.isSubmitting()) return;

    if (this.user && !this.isUpdateDirty()) return;

    const values = this.readFormValues();
    if (!this.validateForm(values)) return;

    this.isSubmitting.set(true);

    if (this.user) {
      this.submitUpdate(values);
    } else {
      this.submitCreate(values);
    }
  }

  private submitUpdate(values: ReturnType<AddEditUserComponent['readFormValues']>): void {
    const userId = Number(this.user?.id);
    if (!Number.isFinite(userId) || userId <= 0) {
      this.toastService.error('User ID not found');
      this.isSubmitting.set(false);
      return;
    }

    if (!this.isUpdateDirty()) {
      this.toastService.info('No changes detected');
      this.isSubmitting.set(false);
      this.activeModal.close(false);
      return;
    }

    const name = (values.name || '').trim();
    const origName = (this.user?.name || '').trim();
    const isNameChanged = name !== origName;

    const mobile = (values.mobile_number || '').trim();
    const origMobile = (this.user?.mobile_number || '').trim();
    const isMobileChanged = mobile !== origMobile;

    const street = (values.street || '').trim();
    const origStreet = (this.user?.street || '').trim();
    const isStreetChanged = street !== origStreet;

    const origCityId = this.user?.city_id ? Number(this.user.city_id) : null;
    const currentCityId = values.city_id && values.city_id > 0 ? values.city_id : null;
    const isCityChanged = currentCityId !== origCityId;

    const origStateId = this.user?.state_id && this.user.state_id > 0 ? this.user.state_id : null;
    const currentStateId = values.state_id && values.state_id > 0 ? values.state_id : null;
    const isStateChanged = currentStateId !== origStateId;

    const currentRoleId = values.user_role_id && values.user_role_id > 0 ? values.user_role_id : null;
    const isRoleChanged = this.hasRoleChanged();

    const isIsActiveChanged = Boolean(values.is_active) !== Boolean(this.user?.is_active);
    const isIsDealerChanged = Boolean(values.is_dealer) !== Boolean(this.user?.is_dealer);
    const isIsFuelCustomerChanged = Boolean(values.is_fuel_customer) !== Boolean(this.user?.is_fuel_customer);
    const isIsFuelVendorChanged = Boolean(values.is_fuel_vendor) !== Boolean(this.user?.is_fuel_vendor);
    const isIsSuperUserChanged = Boolean(values.is_super_user) !== Boolean(this.user?.is_super_user);

    const payload: UpdateUserRequest = {
      id: userId,
    };
    if (isNameChanged) payload.name = name;
    if (isMobileChanged) payload.mobile_number = mobile;
    if (isStreetChanged) payload.street = street;
    if (isCityChanged) payload.city_id = currentCityId || 0;
    if (isStateChanged) payload.state_id = currentStateId || 0;
    if (isRoleChanged) {
      payload.user_role_id = currentRoleId || 0;
      payload.user_role = this.selectedRole() || '';
    }
    if (isIsActiveChanged) payload.is_active = values.is_active;
    if (isIsDealerChanged) payload.is_dealer = values.is_dealer;
    if (isIsFuelCustomerChanged) payload.is_fuel_customer = values.is_fuel_customer;
    if (isIsFuelVendorChanged) payload.is_fuel_vendor = values.is_fuel_vendor;
    if (isIsSuperUserChanged) payload.is_super_user = values.is_super_user;

    const document = values.document;
    const hasFieldChanges = Object.keys(payload).length > 1;

    let updateRequest: Observable<any>;
    if (document && hasFieldChanges) {
      updateRequest = this.uploadProfileImage(userId, document).pipe(
        switchMap(() => this.usersService.updateUser(payload)),
      );
    } else if (document) {
      updateRequest = this.uploadProfileImage(userId, document);
    } else {
      updateRequest = this.usersService.updateUser(payload);
    }

    this.saveUser(updateRequest, 'update');
  }

  private submitCreate(values: ReturnType<AddEditUserComponent['readFormValues']>): void {
    const document = values.document;
    if (!document) {
      this.form.controls.document.markAsTouched();
      this.toastService.error('Image is required');
      this.isSubmitting.set(false);
      return;
    }

    this.saveUser(
      this.usersService.createUser({
        document,
        name: values.name,
        email: values.email,
        mobile_number: values.mobile_number,
        industry_id: values.industry_id,
        user_role_id: values.user_role_id,
        street: values.street,
        city_id: values.city_id,
        state_id: values.state_id,
        is_active: values.is_active,
        is_dealer: values.is_dealer,
        is_fuel_customer: values.is_fuel_customer,
        is_fuel_vendor: values.is_fuel_vendor,
        is_super_user: values.is_super_user,
      }),
      'create',
    );
  }

  private uploadProfileImage(userId: number, document: LogoDocument): Observable<unknown> {
    const payload: UpdateMobileUserProfileRequest = {
      base64_data: document.base64_data,
      content_type: document.content_type,
      filename: document.filename,
      id: userId,
    };
    return this.usersService.adminUpdateMobileUserProfile(payload, userId).pipe(
      switchMap((imageResponse) => {
        if (imageResponse.status === false) {
          return throwError(() => new Error(imageResponse.message?.trim() || 'Failed to update profile image'));
        }
        return of(imageResponse);
      }),
    );
  }

  private saveUser(
    request: Observable<CreateUserResponse | UpdateUserResponse>,
    action: 'create' | 'update',
  ): void {
    request.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || `Failed to ${action} user`);
          return;
        }
        this.toastService.success(
          response.message?.trim() || (action === 'create' ? 'User created successfully' : 'User updated'),
        );
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || `Failed to ${action} user`);
      },
    });
  }

  private readFormValues() {
    const formValue = this.form.getRawValue();
    return {
      document: formValue.document ?? null,
      name: formValue.name.trim(),
      email: formValue.email.trim(),
      mobile_number: formValue.mobile_number.trim(),
      industry_id: formValue.industry_id,
      user_role_id: formValue.user_role_id,
      street: formValue.street.trim(),
      city_id: Number(formValue.city_id) || null,
      state_id: formValue.state_id,
      is_active: formValue.is_active,
      is_dealer: formValue.is_dealer,
      is_fuel_customer: formValue.is_fuel_customer,
      is_fuel_vendor: formValue.is_fuel_vendor,
      is_super_user: formValue.is_super_user,
    };
  }

  private validateForm(values: { name: string; email: string; document: LogoDocument | null }): boolean {
    let isValid = true;
    if (!this.user && !values.document) {
      this.form.controls.document.markAsTouched();
      this.toastService.error('Image is required');
      isValid = false;
    }
    if (!values.name) {
      this.form.controls.name.markAsTouched();
      isValid = false;
    }
    if (!values.email) {
      this.form.controls.email.markAsTouched();
      isValid = false;
    } else if (this.form.controls.email.invalid) {
      this.form.controls.email.markAsTouched();
      return false;
    }
    if (!this.user && this.form.controls.user_role_id.invalid) {
      this.form.controls.user_role_id.markAsTouched();
      this.toastService.error('User role is required');
      isValid = false;
    }
    return isValid;
  }

  private hasRoleChanged(): boolean {
    if (!this.user) return false;
    const currentRoleId = Number(this.form.controls.user_role_id.value) || 0;
    const origRoleId = Number(this.user.user_role_id) || 0;
    if (currentRoleId > 0 && origRoleId > 0) return currentRoleId !== origRoleId;

    const origRoleName = String(this.user.role || '').trim().toLowerCase();
    if (!origRoleName) return currentRoleId > 0;
    const currentRoleName = String(this.selectedRole() || '').trim().toLowerCase();
    return Boolean(currentRoleName) && currentRoleName !== origRoleName;
  }
}
