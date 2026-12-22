import { formatProfileImageUrl } from '../../core/models/user.model';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { Observable, of, throwError } from 'rxjs';
import { switchMap, take } from 'rxjs/operators';
import { CityApiItem, StateApiItem } from '../../core/models/common.model';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { isApiSuccess } from '../../core/utils/api-error.util';
import { CommonDropdownOption } from '../../shared/components/common-dropdown/common-dropdown.component';
import { LogoDocument } from '../../shared/components/logo-upload/logo-upload.model';
import { UpdateMobileUserProfileRequest } from '../users/pages/users-page/users-page.model';
import { UsersService } from '../users/pages/users-page/users-page.service';
import {
  ClientIndustryData,
  IndustryReportingData,
  MyProfile,
  SaveClientIndustryDataRequest,
  SaveIndustryReportingRequest,
  UpdateMyProfileRequest,
} from './my-profile.model';
import { MyProfileService } from './my-profile.service';
import { TopbarService } from '../../layout/components/topbar/topbar.service';

type ReportingColorControlName =
  | 'reporting_theme_color'
  | 'reporting_label_color'
  | 'reporting_value_color'
  | 'reporting_table_header_color';

type ProfileTab = 'station' | 'reporting' | 'email-templates';

@Component({
  selector: 'app-my-profile',
  templateUrl: './my-profile.component.html',
  styleUrl: './my-profile.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyProfileComponent implements OnInit {
  private readonly myProfileService = inject(MyProfileService);
  private readonly usersService = inject(UsersService);
  private readonly authService = inject(AuthService);
  private readonly topbarService = inject(TopbarService);
  private readonly toastService = inject(ToastService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  // Profile section signals
  readonly profile = signal<MyProfile | null>(null);
  readonly isLoading = signal(false);
  readonly isEditing = signal(false);
  readonly isSaving = signal(false);
  readonly selectedImagePreview = signal<string | null>(null);

  readonly states = signal<StateApiItem[]>([]);
  readonly isStatesLoading = signal(false);
  readonly statesLoadFailed = signal(false);

  readonly cities = signal<CityApiItem[]>([]);
  readonly isCitiesLoading = signal(false);
  readonly citiesLoadFailed = signal(false);

  readonly profileForm = this.formBuilder.nonNullable.group({
    name: ['', Validators.required],
    email: [''],
    mobile_number: ['', Validators.pattern(/^(\d{10})?$/)],
    user_role_name: [''],
    street: [''],
    state_id: [null as number | null],
    city_id: [null as number | null],
    document: [null as LogoDocument | null],
  });

  private statesLoaded = false;
  private citiesLoaded = false;
  private loadedStateIdForCities: number | null = null;
  private citiesRequestStateId: number | null = null;

  // Reporting & Branding signals
  readonly activeTab = signal<ProfileTab>('station');

  /**
   * Client-scoped override tabs (Station / Reporting / Email Templates).
   * Only client users may override what the admin has configured globally.
   */
  readonly isClientUser = computed(
    () => (this.authService.currentUser()?.type ?? '').trim().toLowerCase() === 'client',
  );
  readonly isEditingReporting = signal(false);

  /** The Station / Reporting / Email Templates tabs are hidden for Admin users. */
  readonly isAdminRole = computed(() => {
    const userType = (this.authService.currentUser()?.type ?? '').trim().toLowerCase();
    const roleName = (this.profile()?.user_role_name ?? '').trim().toLowerCase();
    return userType === 'admin' || roleName === 'admin';
  });
  /** The Station / Reporting / Email Templates tabs are visible to client users only. */
  readonly showProfileTabs = computed(() => !this.isLoading() && this.isClientUser());

  // Station tab signals & form
  readonly isEditingStation = signal(false);
  readonly isSavingStation = signal(false);
  readonly isLoadingStation = signal(false);
  readonly hasStationChanges = signal(false);
  readonly stationData = signal<ClientIndustryData | null>(null);
  readonly stationImageUrl = signal<string | null>(null);
  readonly stationStates = signal<readonly CommonDropdownOption[]>([]);
  readonly isStationStatesLoading = signal(false);
  readonly stationCities = signal<readonly CommonDropdownOption[]>([]);
  readonly isStationCitiesLoading = signal(false);
  readonly stationStateLabel = signal('');
  readonly stationCityLabel = signal('');

  private initialStationValues = {
    name: '',
    fuel_company_name: '',
    debit_invoice_code: '',
    daily_invoice_code: '',
    browser_debit_invoice_code: '',
    browser_public_sales_invoice_code: '',
    day_start_time: '06:00',
    street: '',
    state_id: null as number | null,
    city_id: null as number | null,
    image_url: '',
  };

  readonly stationForm = this.formBuilder.group({
    name: [{ value: '', disabled: true }, Validators.required],
    fuel_company_name: [{ value: '', disabled: true }],
    debit_invoice_code: [{ value: '', disabled: true }],
    daily_invoice_code: [{ value: '', disabled: true }],
    browser_debit_invoice_code: [{ value: '', disabled: true }],
    browser_public_sales_invoice_code: [{ value: '', disabled: true }],
    day_start_time: [{ value: '06:00', disabled: true }],
    street: [{ value: '', disabled: true }],
    state_id: [{ value: null as number | null, disabled: true }],
    city_id: [{ value: null as number | null, disabled: true }],
    document: [{ value: null as LogoDocument | null, disabled: true }],
  });
  readonly isSavingReporting = signal(false);
  readonly isLoadingReporting = signal(false);
  readonly hasReportingChanges = signal(false);
  readonly overrideReporting = signal(false);
  readonly stationReportingData = signal<IndustryReportingData | null>(null);
  readonly reportingLogoUrl = signal<string | null>(null);
  readonly reportingWatermarkLogoUrl = signal<string | null>(null);

  readonly activeStationId = signal<number | null>(null);
  readonly activeStationName = signal<string>('');

  readonly reportingStates = signal<readonly CommonDropdownOption[]>([]);
  readonly isReportingStatesLoading = signal(false);
  readonly reportingCities = signal<readonly CommonDropdownOption[]>([]);
  readonly isReportingCitiesLoading = signal(false);
  readonly reportingStateLabel = signal('');
  readonly reportingCityLabel = signal('');

  private readonly reportingColorDefaults: Record<ReportingColorControlName, string> = {
    reporting_theme_color: '#063bea',
    reporting_label_color: '#0F172A',
    reporting_value_color: '#212529',
    reporting_table_header_color: '#063bea',
  };

  private initialReportingValues = {
    override_reporting: false,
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
    override_reporting: [{ value: false, disabled: true }],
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

  setActiveTab(tab: ProfileTab): void {
    this.activeTab.set(tab);
  }

  reportingColorValue(controlName: ReportingColorControlName): string {
    const val = this.reportingForm.controls[controlName].value;
    if (val && /^#[0-9A-Fa-f]{6}$/.test(val.trim())) {
      return val.trim();
    }
    return this.reportingColorDefaults[controlName];
  }

  ngOnInit(): void {
    this.disableProfileForm();
    this.disableReportingForm();
    this.disableStationForm();

    // Station state dropdown valueChanges
    this.stationForm.controls.state_id.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((stateId) => {
        const numStateId = Number(stateId) || null;
        const matched = this.stationStates().find((s) => s.id === numStateId);
        this.stationStateLabel.set(matched?.name || '');
        this.stationForm.controls.city_id.setValue(null, { emitEvent: false });
        this.stationCityLabel.set('');
        this.stationCities.set([]);
        if (numStateId) {
          this.loadStationCities(numStateId);
        }
        this.checkStationChanges();
      });

    // Station city dropdown valueChanges
    this.stationForm.controls.city_id.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((cityId) => {
        const numCityId = Number(cityId) || null;
        const matched = this.stationCities().find((c) => c.id === numCityId);
        if (matched) {
          this.stationCityLabel.set(matched.name);
        }
        this.checkStationChanges();
      });

    // Track station form value changes
    this.stationForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.checkStationChanges();
      });

    // Profile state dropdown valueChanges
    this.profileForm.controls.state_id.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((stateId) => this.onStateChanged(stateId));

    // Reporting state dropdown valueChanges
    this.reportingForm.controls.reporting_state_id.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((stateId) => {
        const numStateId = Number(stateId) || null;
        const matched = this.reportingStates().find((s) => s.id === numStateId);
        this.reportingStateLabel.set(matched?.name || '');
        this.reportingForm.controls.reporting_city_id.setValue(null, { emitEvent: false });
        this.reportingCityLabel.set('');
        this.reportingCities.set([]);
        if (numStateId) {
          this.loadReportingCities(numStateId);
        }
        this.checkReportingChanges();
      });

    // Reporting city dropdown valueChanges
    this.reportingForm.controls.reporting_city_id.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((cityId) => {
        const numCityId = Number(cityId) || null;
        const matched = this.reportingCities().find((c) => c.id === numCityId);
        if (matched) {
          this.reportingCityLabel.set(matched.name);
        }
        this.checkReportingChanges();
      });

    // Track reporting form value changes
    this.reportingForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.checkReportingChanges();
      });

    // Resolve initial active fuel station
    const initialStationId = this.authService.getStoredIndustryId() || this.topbarService.industryId();
    this.activeStationId.set(initialStationId);
    this.activeStationName.set(this.authService.currentUser()?.stationName || 'Current Station');

    // Subscribe to topbar station changes
    this.topbarService.industryChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((newStationId) => {
        if (!this.isClientUser()) return;
        this.activeStationId.set(newStationId);
        this.activeStationName.set(this.authService.currentUser()?.stationName || 'Current Station');
        if (this.isEditingReporting()) {
          this.cancelEditingReporting();
        }
        if (this.isEditingStation()) {
          this.cancelEditingStation();
        }
        this.loadReportingForActiveStation(newStationId);
        this.loadStationForActiveStation(newStationId);
      });

    // Load profile and station reporting
    this.loadMyProfile();
    if (this.isClientUser() && initialStationId) {
      this.loadReportingForActiveStation(initialStationId);
      this.loadStationForActiveStation(initialStationId);
    }
  }

  // ==================== PROFILE METHODS ====================

  startEdit(): void {
    if (this.isLoading() || this.isEditing()) return;
    this.isEditing.set(true);
    this.profileForm.enable({ emitEvent: false });
    this.lockReadonlyFields();
    this.loadStates();
    const stateId = Number(this.profileForm.controls.state_id.value) || null;
    if (stateId) {
      this.loadCities(stateId);
    }
  }

  cancelEdit(): void {
    if (this.isSaving()) return;
    this.selectedImagePreview.set(null);
    this.isEditing.set(false);
    this.disableProfileForm();
    this.loadMyProfile();
  }

  saveProfile(): void {
    if (this.isSaving()) return;
    this.profileForm.markAllAsTouched();
    if (this.profileForm.invalid) {
      this.toastService.error('Please fix all validation errors before saving');
      return;
    }

    const profile = this.profile();
    if (!profile) {
      this.toastService.error('Profile not found');
      return;
    }

    const values = this.profileForm.getRawValue();
    // 0/null means "no value" and the API clears the stored reference. Never send
    // 0 as an id: it does not exist in the master tables and breaks the FK.
    const stateId = Number(values.state_id) || null;
    const cityId = this.resolveCityId(Number(values.city_id) || null);
    const payload: UpdateMyProfileRequest = {
      name: values.name.trim(),
      mobile_number: values.mobile_number.trim() || '',
      street: values.street.trim() || '',
      city_id: cityId,
      state_id: stateId,
      country_id: Number(profile.country_id) || null,
    };
    const selectedDocument = values.document;
    const updateRequest = selectedDocument
      ? this.uploadProfileImage(profile.id, selectedDocument).pipe(
          switchMap(() => this.myProfileService.updateMyProfile(payload)),
        )
      : this.myProfileService.updateMyProfile(payload);

    this.isSaving.set(true);
    updateRequest
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSaving.set(false);
          if (!response?.status) {
            this.toastService.error(response?.message || 'Failed to update profile');
            return;
          }
          if (this.selectedImagePreview()) {
            this.topbarService.setProfileImage(this.selectedImagePreview());
          }
          this.toastService.success(response?.message || 'Profile updated successfully');
          this.isEditing.set(false);
          this.selectedImagePreview.set(null);
          this.disableProfileForm();
          this.loadMyProfile();
          this.topbarService.requestIndustryListRefresh();
        },
        error: (error) => {
          this.isSaving.set(false);
          this.toastService.error(error?.error?.message || error?.message || 'Failed to update profile');
        },
      });
  }

  onMobileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D+/g, '').slice(0, 10);
    this.profileForm.controls.mobile_number.setValue(digits);
  }

  onStateOpened(): void {
    if (!this.statesLoaded && !this.isStatesLoading()) {
      this.loadStates();
    }
  }

  retryLoadStates(): void {
    this.statesLoaded = false;
    this.loadStates();
  }

  onCityOpened(): void {
    const stateId = Number(this.profileForm.controls.state_id.value) || null;
    if (!stateId) return;
    if (!this.citiesLoaded || this.loadedStateIdForCities !== stateId) {
      this.loadCities(stateId);
    }
  }

  retryLoadCities(): void {
    const stateId = Number(this.profileForm.controls.state_id.value) || null;
    if (!stateId) return;
    this.citiesLoaded = false;
    this.loadCities(stateId);
  }

  showNameError(): boolean {
    const nameControl = this.profileForm.controls.name;
    return nameControl.invalid && (nameControl.touched || this.isEditing());
  }

  showMobileError(): boolean {
    const mobileControl = this.profileForm.controls.mobile_number;
    return mobileControl.invalid && mobileControl.touched;
  }

  selectedStateLabel(): string {
    const stateId = Number(this.profileForm.controls.state_id.value);
    const matchedState = this.states().find((state) => Number(state.id) === stateId);
    if (matchedState?.name) return matchedState.name;
    const profile = this.profile();
    if (profile && Number(profile.state_id) === stateId) return profile.state_name ?? '';
    return '';
  }

  selectedCityLabel(): string {
    const cityId = Number(this.profileForm.controls.city_id.value);
    if (cityId > 0) {
      const matchedCity = this.cities().find((city) => Number(city.id) === cityId);
      if (matchedCity?.name) return matchedCity.name;
      const profile = this.profile();
      if (profile && Number(profile.city_id) === cityId) return profile.city_name ?? '';
    }
    return this.profile()?.city_name?.trim() || '';
  }

  onProfilePhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (!file) return;

    const acceptedTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
    if (!acceptedTypes.has(file.type)) {
      this.toastService.error('Please select a valid image (PNG, JPG, WEBP, or GIF)');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.toastService.error('Image must be 2 MB or smaller');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result.startsWith('data:')) {
        this.toastService.error('Failed to read image');
        return;
      }
      this.profileForm.controls.document.setValue({
        base64_data: result,
        content_type: file.type || 'image/png',
        filename: file.name || 'profile.png',
      });
      this.selectedImagePreview.set(result);
    };
    reader.readAsDataURL(file);
  }

  profileImageUrl(): string | null {
    const preview = this.selectedImagePreview();
    if (preview) return preview;
    return formatProfileImageUrl(this.profile()?.image_url);
  }

  profileName(): string {
    return this.profileForm.controls.name.value.trim() || 'My profile';
  }

  profileRole(): string {
    return this.profileForm.controls.user_role_name.value.trim() || 'Role';
  }

  private loadMyProfile(): void {
    this.isLoading.set(true);
    this.myProfileService
      .getMyProfile()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response?.status && response.data) {
            this.applyProfile(response.data);
            return;
          }
          this.profile.set(null);
          this.toastService.error(response?.message || 'Failed to load profile');
        },
        error: (error) => {
          this.isLoading.set(false);
          this.toastService.error(error?.error?.message || 'Failed to load profile');
        },
      });
  }

  private applyProfile(profile: MyProfile): void {
    const formattedImageUrl = formatProfileImageUrl(profile.image_url);
    this.profile.set({
      ...profile,
      image_url: formattedImageUrl,
    });
    if (formattedImageUrl) {
      this.topbarService.setProfileImage(formattedImageUrl);
    }
    this.authService.applyMyProfile(profile);
    this.profileForm.patchValue(
      {
        name: profile.name ?? '',
        email: profile.email ?? '',
        mobile_number: profile.mobile_number ?? '',
        user_role_name: profile.user_role_name ?? '',
        street: profile.street ?? '',
        state_id: profile.state_id ? Number(profile.state_id) : null,
        city_id: profile.city_id ? Number(profile.city_id) : null,
        document: null,
      },
      { emitEvent: false },
    );
    this.profileForm.markAsUntouched();
    const stateId = Number(profile.state_id) || null;
    if (stateId) {
      this.loadCities(stateId);
    }
  }

  private disableProfileForm(): void {
    this.profileForm.disable({ emitEvent: false });
  }

  private uploadProfileImage(profileId: number, document: LogoDocument): Observable<unknown> {
    const imagePayload: UpdateMobileUserProfileRequest = {
      base64_data: document.base64_data,
      content_type: document.content_type,
      filename: document.filename,
      id: profileId,
    };
    const isClientUser = this.authService.currentUser()?.type?.toLowerCase().trim() === 'client';
    const imageRequest = isClientUser
      ? this.usersService.clientUpdateMobileUserProfile(imagePayload, profileId)
      : this.usersService.adminUpdateMobileUserProfile(imagePayload, profileId);

    return imageRequest.pipe(
      switchMap((imageResponse) => {
        if (!isApiSuccess(imageResponse)) {
          return throwError(() => new Error(imageResponse.message?.trim() || 'Failed to update profile image'));
        }
        return of(imageResponse);
      }),
    );
  }

  private lockReadonlyFields(): void {
    this.profileForm.controls.email.disable({ emitEvent: false });
    this.profileForm.controls.user_role_name.disable({ emitEvent: false });
  }

  private onStateChanged(stateId: number | null): void {
    const normalizedStateId = Number(stateId) || null;
    if (this.citiesLoaded && this.loadedStateIdForCities === normalizedStateId) return;

    const profileStateId = Number(this.profile()?.state_id) || null;
    if (!this.citiesLoaded && normalizedStateId === profileStateId) {
      if (normalizedStateId) this.loadCities(normalizedStateId);
      return;
    }

    this.profileForm.controls.city_id.setValue(null, { emitEvent: false });
    this.cities.set([]);
    this.citiesLoaded = false;
    this.loadedStateIdForCities = null;
    if (normalizedStateId) {
      this.loadCities(normalizedStateId);
    }
  }

  private resolveCityId(cityId: number | null): number | null {
    if (cityId && cityId > 0) return cityId;
    const cityName = this.profile()?.city_name?.trim().toLowerCase();
    if (!cityName) return null;
    const matchedCity = this.cities().find((city) => city.name.trim().toLowerCase() === cityName);
    return matchedCity ? Number(matchedCity.id) : null;
  }

  private applyCityIdFromName(cities: CityApiItem[], stateId: number): void {
    if (Number(this.profileForm.controls.city_id.value) > 0) return;
    const profile = this.profile();
    if ((Number(profile?.state_id) || null) !== stateId) return;
    const cityName = profile?.city_name?.trim().toLowerCase();
    if (!cityName) return;
    const matchedCity = cities.find((city) => city.name.trim().toLowerCase() === cityName);
    if (!matchedCity) return;
    this.profileForm.controls.city_id.setValue(Number(matchedCity.id), { emitEvent: false });
  }

  private loadStates(): void {
    if (this.isStatesLoading()) return;
    this.isStatesLoading.set(true);
    this.statesLoadFailed.set(false);
    this.usersService
      .getAllStates()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isStatesLoading.set(false);
          if (response.status === false) {
            this.statesLoadFailed.set(true);
            return;
          }
          const rows = Array.isArray(response.data) ? response.data : [];
          this.states.set(rows.filter((state) => Number(state.id) > 0 && String(state.name).trim()));
          this.statesLoaded = true;
        },
        error: () => {
          this.isStatesLoading.set(false);
          this.statesLoadFailed.set(true);
        },
      });
  }

  private loadCities(stateId: number): void {
    this.citiesRequestStateId = stateId;
    this.isCitiesLoading.set(true);
    this.citiesLoadFailed.set(false);
    this.usersService
      .getCityDropdown(stateId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (this.citiesRequestStateId !== stateId) return;
          this.isCitiesLoading.set(false);
          if (response.status === false) {
            this.citiesLoadFailed.set(true);
            return;
          }
          const rows = Array.isArray(response.data) ? response.data : [];
          const cities = rows.filter((city) => Number(city.id) > 0 && String(city.name).trim());
          this.cities.set(cities);
          this.citiesLoaded = true;
          this.loadedStateIdForCities = stateId;
          this.applyCityIdFromName(cities, stateId);
        },
        error: () => {
          if (this.citiesRequestStateId !== stateId) return;
          this.isCitiesLoading.set(false);
          this.citiesLoadFailed.set(true);
        },
      });
  }

  // ==================== REPORTING & BRANDING METHODS ====================

  private disableReportingForm(): void {
    this.reportingForm.disable({ emitEvent: false });
  }

  startEditingReporting(): void {
    if (this.isLoadingReporting() || this.isEditingReporting()) return;
    this.isEditingReporting.set(true);
    this.reportingForm.enable({ emitEvent: false });

    if (this.reportingStates().length === 0) {
      this.loadReportingStates();
    }
    const currentStateId = Number(this.reportingForm.controls.reporting_state_id.value);
    if (currentStateId && this.reportingCities().length === 0) {
      this.loadReportingCities(currentStateId);
    }
    this.checkReportingChanges();
  }

  cancelEditingReporting(): void {
    if (this.isSavingReporting()) return;

    this.reportingForm.patchValue({
      override_reporting: this.initialReportingValues.override_reporting,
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

    this.overrideReporting.set(this.initialReportingValues.override_reporting);
    this.reportingLogoUrl.set(this.initialReportingValues.reporting_logo_url || null);
    this.reportingWatermarkLogoUrl.set(this.initialReportingValues.reporting_watermark_logo_url || null);

    const station = this.stationReportingData();
    this.reportingStateLabel.set(station?.reporting_state_name || '');
    this.reportingCityLabel.set(station?.reporting_city_name || '');

    this.reportingForm.disable({ emitEvent: false });
    this.isEditingReporting.set(false);
    this.hasReportingChanges.set(false);
  }

  onOverrideToggleChanged(event: Event): void {
    const isChecked = (event.target as HTMLInputElement).checked;
    this.overrideReporting.set(isChecked);
    this.reportingForm.controls.override_reporting.setValue(isChecked, { emitEvent: false });

    const st = this.stationReportingData();
    if (!st) return;

    if (isChecked) {
      if (
        st.station_custom &&
        (st.station_custom.reporting_company_name ||
          st.station_custom.reporting_gst_number ||
          st.station_custom.reporting_logo_url ||
          st.station_custom.reporting_watermark_logo_url)
      ) {
        this.populateReportingData({ ...st, ...st.station_custom } as IndustryReportingData, true);
      } else {
        this.checkReportingChanges();
      }
    } else {
      if (st.owner_defaults && Object.keys(st.owner_defaults).length > 0) {
        this.populateReportingData({ ...st, ...st.owner_defaults } as IndustryReportingData, false);
      } else {
        this.populateReportingData(st, false);
      }
    }
    this.reportingForm.enable({ emitEvent: false });
    this.checkReportingChanges();
  }

  onColorPickerChange(event: Event, controlName: ReportingColorControlName): void {
    const input = event.target as HTMLInputElement;
    if (input?.value) {
      this.reportingForm.controls[controlName].setValue(input.value);
      this.checkReportingChanges();
    }
  }

  onReportingStateOpened(): void {
    if (this.reportingStates().length === 0) {
      this.loadReportingStates();
    }
  }

  onReportingCityOpened(): void {
    const stateId = Number(this.reportingForm.controls.reporting_state_id.value);
    if (stateId && this.reportingCities().length === 0) {
      this.loadReportingCities(stateId);
    }
  }

  saveReportingChanges(): void {
    if (this.isSavingReporting()) return;

    const stationId = this.activeStationId();
    if (!stationId) {
      this.toastService.error('No active fuel station selected');
      return;
    }

    const values = this.reportingForm.getRawValue();
    const logoDoc = values.reporting_logo?.base64_data ? values.reporting_logo : null;
    const watermarkLogoDoc = values.reporting_watermark_logo?.base64_data ? values.reporting_watermark_logo : null;
    const payload: SaveIndustryReportingRequest = {
      industry_id: stationId,
      override_reporting: Boolean(values.override_reporting),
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
      reporting_logo: logoDoc,
      reporting_watermark_logo: watermarkLogoDoc,
    };

    this.isSavingReporting.set(true);
    this.reportingForm.disable({ emitEvent: false });

    this.myProfileService
      .saveIndustryReporting(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSavingReporting.set(false);
          if (!res?.status) {
            this.reportingForm.enable({ emitEvent: false });
            this.toastService.error(res?.message || 'Failed to save reporting details');
            return;
          }
          this.toastService.success(res?.message || 'Reporting details saved successfully');
          this.isEditingReporting.set(false);
          this.disableReportingForm();
          this.loadReportingForActiveStation(stationId);
        },
        error: (err) => {
          this.isSavingReporting.set(false);
          this.reportingForm.enable({ emitEvent: false });
          this.toastService.error(err?.error?.message || err?.message || 'Failed to save reporting details');
        },
      });
  }

  private loadReportingForActiveStation(stationId: number): void {
    if (!stationId) return;
    this.isLoadingReporting.set(true);
    this.myProfileService
      .getIndustryReporting(stationId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          this.isLoadingReporting.set(false);
          let rawData: any = res?.data;
          if (rawData && rawData.data && typeof rawData.data === 'object') {
            rawData = rawData.data;
          }
          const stationData = (rawData as IndustryReportingData) || null;
          this.stationReportingData.set(stationData);

          if (!stationData) return;

          if (stationData.industry_name) {
            this.activeStationName.set(stationData.industry_name);
          }

          const hasOverride = Boolean(stationData.override_reporting);
          this.overrideReporting.set(hasOverride);

          if (hasOverride) {
            const dataToUse =
              stationData.station_custom &&
              (stationData.station_custom.reporting_company_name ||
                stationData.station_custom.reporting_gst_number ||
                stationData.station_custom.reporting_logo_url ||
                stationData.station_custom.reporting_watermark_logo_url)
                ? { ...stationData, ...stationData.station_custom }
                : stationData;
            this.populateReportingData(dataToUse, true);
          } else {
            const dataToUse =
              stationData.owner_defaults &&
              (stationData.owner_defaults.reporting_company_name ||
                stationData.owner_defaults.reporting_gst_number ||
                stationData.owner_defaults.reporting_phone ||
                stationData.owner_defaults.reporting_email)
                ? { ...stationData, ...stationData.owner_defaults }
                : stationData;
            this.populateReportingData(dataToUse, false);
          }
        },
        error: () => {
          this.isLoadingReporting.set(false);
        },
      });
  }

  private populateReportingData(data: IndustryReportingData, isOverride: boolean): void {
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
      override_reporting: isOverride,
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

    this.overrideReporting.set(isOverride);
    this.reportingLogoUrl.set(logoUrl || null);
    this.reportingWatermarkLogoUrl.set(watermarkLogoUrl || null);
    this.reportingStateLabel.set(data.reporting_state_name || '');
    this.reportingCityLabel.set(data.reporting_city_name || '');

    this.reportingForm.patchValue(
      {
        override_reporting: isOverride,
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
      },
      { emitEvent: false }
    );

    if (!this.isEditingReporting()) {
      this.reportingForm.disable({ emitEvent: false });
    }

    if (stateId) {
      this.loadReportingCities(stateId);
    }
    this.checkReportingChanges();
  }

  private checkReportingChanges(): void {
    const values = this.reportingForm.getRawValue();
    const hasDoc = Boolean(values.reporting_logo?.base64_data);
    const hasWatermarkDoc = Boolean(values.reporting_watermark_logo?.base64_data);
    const overrideChanged = Boolean(values.override_reporting) !== this.initialReportingValues.override_reporting;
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
    const stateChanged =
      (values.reporting_state_id ? Number(values.reporting_state_id) : null) !==
      this.initialReportingValues.reporting_state_id;
    const cityChanged =
      (values.reporting_city_id ? Number(values.reporting_city_id) : null) !==
      this.initialReportingValues.reporting_city_id;
    const pinChanged = (values.reporting_pincode || '').trim() !== this.initialReportingValues.reporting_pincode;

    this.hasReportingChanges.set(
      hasDoc ||
        hasWatermarkDoc ||
        overrideChanged ||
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
    this.usersService
      .getAllStates()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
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
    this.usersService
      .getCityDropdown(stateId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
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

  // ==================== STATION TAB METHODS ====================

  private disableStationForm(): void {
    this.stationForm.disable({ emitEvent: false });
  }

  private normalizeDayStartTimeForInput(value: string | null | undefined): string {
    const raw = (value || '').trim();
    if (!raw) return '06:00';
    return raw.length >= 5 ? raw.slice(0, 5) : raw;
  }

  private formatDayStartTimeForSave(value: string | null | undefined): string {
    const raw = (value || '').trim();
    if (!raw) return '06:00:00';
    return raw.length === 5 ? `${raw}:00` : raw;
  }

  startEditingStation(): void {
    if (this.isLoadingStation() || this.isEditingStation()) return;
    this.isEditingStation.set(true);
    this.stationForm.enable({ emitEvent: false });
    this.stationForm.controls.fuel_company_name.disable({ emitEvent: false });

    if (this.stationStates().length === 0) {
      this.loadStationStates();
    }
    const currentStateId = Number(this.stationForm.controls.state_id.value);
    if (currentStateId && this.stationCities().length === 0) {
      this.loadStationCities(currentStateId);
    }
    this.checkStationChanges();
  }

  cancelEditingStation(): void {
    if (this.isSavingStation()) return;

    this.stationForm.patchValue({
      name: this.initialStationValues.name,
      fuel_company_name: this.initialStationValues.fuel_company_name,
      debit_invoice_code: this.initialStationValues.debit_invoice_code,
      daily_invoice_code: this.initialStationValues.daily_invoice_code,
      browser_debit_invoice_code: this.initialStationValues.browser_debit_invoice_code,
      browser_public_sales_invoice_code: this.initialStationValues.browser_public_sales_invoice_code,
      day_start_time: this.initialStationValues.day_start_time,
      street: this.initialStationValues.street,
      state_id: this.initialStationValues.state_id,
      city_id: this.initialStationValues.city_id,
      document: null,
    }, { emitEvent: false });

    this.stationImageUrl.set(this.initialStationValues.image_url || null);
    const station = this.stationData();
    this.stationStateLabel.set(station?.state_name || '');
    this.stationCityLabel.set(station?.city_name || '');

    this.disableStationForm();
    this.isEditingStation.set(false);
    this.hasStationChanges.set(false);
  }

  onStationStateOpened(): void {
    if (this.stationStates().length === 0) {
      this.loadStationStates();
    }
  }

  onStationCityOpened(): void {
    const stateId = Number(this.stationForm.controls.state_id.value);
    if (stateId && this.stationCities().length === 0) {
      this.loadStationCities(stateId);
    }
  }

  saveStationChanges(): void {
    if (this.isSavingStation()) return;

    const stationId = this.activeStationId();
    if (!stationId) {
      this.toastService.error('No active fuel station selected');
      return;
    }

    const values = this.stationForm.getRawValue();
    const trimmedName = (values.name || '').trim();
    if (!trimmedName) {
      this.stationForm.controls.name.markAsTouched();
      this.toastService.error('Fuel station name is required');
      return;
    }

    const doc = values.document?.base64_data ? values.document : null;
    const payload: SaveClientIndustryDataRequest = {
      industry_id: stationId,
      name: trimmedName,
      debit_invoice_code: (values.debit_invoice_code || '').trim() || null,
      daily_invoice_code: (values.daily_invoice_code || '').trim() || null,
      browser_debit_invoice_code: (values.browser_debit_invoice_code || '').trim() || null,
      browser_public_sales_invoice_code: (values.browser_public_sales_invoice_code || '').trim() || null,
      day_start_time: this.formatDayStartTimeForSave(values.day_start_time),
      street: (values.street || '').trim() || null,
      state_id: values.state_id ? Number(values.state_id) : null,
      city_id: values.city_id ? Number(values.city_id) : null,
      document: doc,
    };

    this.isSavingStation.set(true);
    this.disableStationForm();

    this.myProfileService
      .saveClientIndustryData(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSavingStation.set(false);
          if (!res?.status) {
            this.stationForm.enable({ emitEvent: false });
            this.stationForm.controls.fuel_company_name.disable({ emitEvent: false });
            this.toastService.error(res?.message || 'Failed to save fuel station details');
            return;
          }
          this.toastService.success(res?.message || 'Fuel station details saved successfully');
          this.isEditingStation.set(false);
          this.activeStationName.set(trimmedName);
          this.loadStationForActiveStation(stationId);
        },
        error: (err) => {
          this.isSavingStation.set(false);
          this.stationForm.enable({ emitEvent: false });
          this.stationForm.controls.fuel_company_name.disable({ emitEvent: false });
          this.toastService.error(err?.error?.message || err?.message || 'Failed to save fuel station details');
        },
      });
  }

  private loadStationForActiveStation(stationId: number): void {
    if (!stationId) return;
    this.isLoadingStation.set(true);
    this.myProfileService
      .getClientIndustryData(stationId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          this.isLoadingStation.set(false);
          let rawData: any = res?.data;
          if (rawData && rawData.data && typeof rawData.data === 'object') {
            rawData = rawData.data;
          }
          const station = (rawData as ClientIndustryData) || null;
          this.stationData.set(station);
          if (!station) return;

          const dayStartTime = this.normalizeDayStartTimeForInput(station.day_start_time);
          const stateId = station.state_id ? Number(station.state_id) : null;
          const cityId = station.city_id ? Number(station.city_id) : null;
          const imageUrl = station.image_url || '';

          this.initialStationValues = {
            name: station.name || '',
            fuel_company_name: station.fuel_company_name || '',
            debit_invoice_code: station.debit_invoice_code || '',
            daily_invoice_code: station.daily_invoice_code || '',
            browser_debit_invoice_code: station.browser_debit_invoice_code || '',
            browser_public_sales_invoice_code: station.browser_public_sales_invoice_code || '',
            day_start_time: dayStartTime,
            street: station.street || '',
            state_id: stateId,
            city_id: cityId,
            image_url: imageUrl,
          };

          if (station.name) {
            this.activeStationName.set(station.name);
          }
          this.stationImageUrl.set(imageUrl || null);
          this.stationStateLabel.set(station.state_name || '');
          this.stationCityLabel.set(station.city_name || '');

          this.stationForm.patchValue({
            name: station.name || '',
            fuel_company_name: station.fuel_company_name || '',
            debit_invoice_code: station.debit_invoice_code || '',
            daily_invoice_code: station.daily_invoice_code || '',
            browser_debit_invoice_code: station.browser_debit_invoice_code || '',
            browser_public_sales_invoice_code: station.browser_public_sales_invoice_code || '',
            day_start_time: dayStartTime,
            street: station.street || '',
            state_id: stateId,
            city_id: cityId,
            document: null,
          }, { emitEvent: false });

          if (!this.isEditingStation()) {
            this.disableStationForm();
          } else {
            this.stationForm.controls.fuel_company_name.disable({ emitEvent: false });
          }

          if (stateId) {
            this.loadStationCities(stateId);
          }
          this.checkStationChanges();
        },
        error: () => {
          this.isLoadingStation.set(false);
        },
      });
  }

  private checkStationChanges(): void {
    const values = this.stationForm.getRawValue();
    const hasDoc = Boolean(values.document?.base64_data);
    const nameChanged = (values.name || '').trim() !== this.initialStationValues.name;
    const debitChanged = (values.debit_invoice_code || '').trim() !== this.initialStationValues.debit_invoice_code;
    const dailyChanged = (values.daily_invoice_code || '').trim() !== this.initialStationValues.daily_invoice_code;
    const browserDebitChanged = (values.browser_debit_invoice_code || '').trim() !== this.initialStationValues.browser_debit_invoice_code;
    const browserPublicSalesChanged = (values.browser_public_sales_invoice_code || '').trim() !== this.initialStationValues.browser_public_sales_invoice_code;
    const timeChanged = (values.day_start_time || '').trim() !== this.initialStationValues.day_start_time;
    const streetChanged = (values.street || '').trim() !== this.initialStationValues.street;
    const stateChanged = (values.state_id ? Number(values.state_id) : null) !== this.initialStationValues.state_id;
    const cityChanged = (values.city_id ? Number(values.city_id) : null) !== this.initialStationValues.city_id;

    this.hasStationChanges.set(
      hasDoc ||
      nameChanged ||
      debitChanged ||
      dailyChanged ||
      browserDebitChanged ||
      browserPublicSalesChanged ||
      timeChanged ||
      streetChanged ||
      stateChanged ||
      cityChanged
    );
  }

  private loadStationStates(): void {
    if (this.isStationStatesLoading()) return;
    this.isStationStatesLoading.set(true);
    this.usersService
      .getAllStates()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isStationStatesLoading.set(false);
          const rows = Array.isArray(res.data) ? res.data : [];
          const options: CommonDropdownOption[] = rows
            .map((s) => ({ id: Number(s.id), name: String(s.name || '').trim() }))
            .filter((s) => s.id > 0 && Boolean(s.name));
          this.stationStates.set(options);

          const currentStateId = Number(this.stationForm.controls.state_id.value);
          if (currentStateId) {
            const match = options.find((o) => o.id === currentStateId);
            if (match && !this.stationStateLabel()) {
              this.stationStateLabel.set(match.name);
            }
          }
        },
        error: () => {
          this.isStationStatesLoading.set(false);
        },
      });
  }

  private loadStationCities(stateId: number): void {
    if (!stateId) return;
    this.isStationCitiesLoading.set(true);
    this.usersService
      .getCityDropdown(stateId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isStationCitiesLoading.set(false);
          const rows = Array.isArray(res.data) ? res.data : [];
          const options: CommonDropdownOption[] = rows
            .map((c) => ({ id: Number(c.id), name: String(c.name || '').trim() }))
            .filter((c) => c.id > 0 && Boolean(c.name));
          this.stationCities.set(options);

          const currentCityId = Number(this.stationForm.controls.city_id.value);
          if (currentCityId) {
            const match = options.find((o) => o.id === currentCityId);
            if (match && !this.stationCityLabel()) {
              this.stationCityLabel.set(match.name);
            }
          }
        },
        error: () => {
          this.isStationCitiesLoading.set(false);
        },
      });
  }
}
