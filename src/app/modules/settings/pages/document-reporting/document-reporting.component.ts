import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder } from '@angular/forms';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../core/services/toast.service';
import { extractApiErrorMessage, isApiSuccess } from '../../../../core/utils/api-error.util';
import { CommonDropdownOption } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { LogoDocument } from '../../../../shared/components/logo-upload/logo-upload.model';
import { UsersService } from '../../../users/pages/users-page/users-page.service';
import { AdminReportingData, SaveAdminReportingRequest } from './document-reporting.model';
import { AdminDocumentReportingService } from './document-reporting.service';

type ReportingColorControlName =
  | 'reporting_theme_color'
  | 'reporting_label_color'
  | 'reporting_value_color'
  | 'reporting_table_header_color';

@Component({
  selector: 'app-admin-document-reporting',
  templateUrl: './document-reporting.component.html',
  styleUrl: './document-reporting.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDocumentReportingComponent implements OnInit {
  private readonly adminReportingService = inject(AdminDocumentReportingService);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly isEditingReporting = signal(false);
  readonly isSavingReporting = signal(false);
  readonly isLoadingReporting = signal(false);
  readonly hasReportingChanges = signal(false);
  readonly reportingData = signal<AdminReportingData | null>(null);
  readonly reportingLogoUrl = signal<string | null>(null);
  readonly reportingWatermarkLogoUrl = signal<string | null>(null);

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
    reporting_table_header_color: '#FFFFFF',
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

  ngOnInit(): void {
    this.disableReportingForm();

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

    this.reportingForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.checkReportingChanges();
      });

    this.loadAdminReporting();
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

    this.reportingForm.patchValue(
      {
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
      },
      { emitEvent: false },
    );

    this.reportingLogoUrl.set(this.initialReportingValues.reporting_logo_url || null);
    this.reportingWatermarkLogoUrl.set(this.initialReportingValues.reporting_watermark_logo_url || null);

    const data = this.reportingData();
    this.reportingStateLabel.set(data?.reporting_state_name || '');
    this.reportingCityLabel.set(data?.reporting_city_name || '');

    this.disableReportingForm();
    this.isEditingReporting.set(false);
    this.hasReportingChanges.set(false);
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

    const values = this.reportingForm.getRawValue();
    const logoDoc = values.reporting_logo?.base64_data ? values.reporting_logo : null;
    const watermarkLogoDoc = values.reporting_watermark_logo?.base64_data
      ? values.reporting_watermark_logo
      : null;

    const payload: SaveAdminReportingRequest = {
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
      reporting_pincode: (values.reporting_pincode || '').trim() || null,
      reporting_city_id: values.reporting_city_id ? Number(values.reporting_city_id) : null,
      reporting_state_id: values.reporting_state_id ? Number(values.reporting_state_id) : null,
    };

    if (logoDoc) {
      payload.reporting_logo = logoDoc;
    }
    if (watermarkLogoDoc) {
      payload.reporting_watermark_logo = watermarkLogoDoc;
    }

    this.isSavingReporting.set(true);
    this.disableReportingForm();

    this.adminReportingService
      .saveAdminReporting(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSavingReporting.set(false);
          if (!isApiSuccess(res)) {
            this.reportingForm.enable({ emitEvent: false });
            this.toastService.error(res?.message || 'Failed to save reporting details');
            return;
          }
          this.toastService.success(res?.message || 'Reporting details saved successfully');
          this.isEditingReporting.set(false);
          this.disableReportingForm();
          this.loadAdminReporting();
        },
        error: (err) => {
          this.isSavingReporting.set(false);
          this.reportingForm.enable({ emitEvent: false });
          this.toastService.error(extractApiErrorMessage(err, 'Failed to save reporting details'));
        },
      });
  }

  private disableReportingForm(): void {
    this.reportingForm.disable({ emitEvent: false });
  }

  private loadAdminReporting(): void {
    this.isLoadingReporting.set(true);
    this.adminReportingService
      .getAdminReporting()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          this.isLoadingReporting.set(false);
          if (!isApiSuccess(res)) {
            this.toastService.error(res?.message || 'Failed to load reporting details');
            return;
          }
          let rawData: any = res?.data;
          if (rawData && rawData.data && typeof rawData.data === 'object') {
            rawData = rawData.data;
          }
          const data = (rawData as AdminReportingData) || null;
          this.reportingData.set(data);
          if (data) {
            this.populateReportingData(data);
          }
        },
        error: (err) => {
          this.isLoadingReporting.set(false);
          this.toastService.error(extractApiErrorMessage(err, 'Failed to load reporting details'));
        },
      });
  }

  private populateReportingData(data: AdminReportingData): void {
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

    this.reportingForm.patchValue(
      {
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
      { emitEvent: false },
    );

    if (!this.isEditingReporting()) {
      this.disableReportingForm();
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
    const companyChanged =
      (values.reporting_company_name || '').trim() !== this.initialReportingValues.reporting_company_name;
    const phoneChanged = (values.reporting_phone || '').trim() !== this.initialReportingValues.reporting_phone;
    const emailChanged = (values.reporting_email || '').trim() !== this.initialReportingValues.reporting_email;
    const gstChanged =
      (values.reporting_gst_number || '').trim() !== this.initialReportingValues.reporting_gst_number;
    const vatChanged =
      (values.reporting_vat_number || '').trim() !== this.initialReportingValues.reporting_vat_number;
    const cinChanged =
      (values.reporting_cin_number || '').trim() !== this.initialReportingValues.reporting_cin_number;
    const colorChanged = (Object.keys(this.reportingColorDefaults) as ReportingColorControlName[]).some(
      (key) => (values[key] || '').trim().toLowerCase() !== this.initialReportingValues[key].toLowerCase(),
    );
    const streetChanged =
      (values.reporting_street || '').trim() !== this.initialReportingValues.reporting_street;
    const stateChanged =
      (values.reporting_state_id ? Number(values.reporting_state_id) : null) !==
      this.initialReportingValues.reporting_state_id;
    const cityChanged =
      (values.reporting_city_id ? Number(values.reporting_city_id) : null) !==
      this.initialReportingValues.reporting_city_id;
    const pinChanged =
      (values.reporting_pincode || '').trim() !== this.initialReportingValues.reporting_pincode;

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
        pinChanged,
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
}
