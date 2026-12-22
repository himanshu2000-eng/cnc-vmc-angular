import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder } from '@angular/forms';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { FuelStationVendorDropdownItem } from '../../client-vendor/client-vendor.model';
import { ClientVendorService } from '../../client-vendor/client-vendor.service';
import {
  ReportSettingsData,
  UpdateReportSettingsPayload,
} from './report-configuration.model';
import { ReportConfigurationService } from './report-configuration.service';

@Component({
  selector: 'app-report-configuration',
  standalone: false,
  templateUrl: './report-configuration.component.html',
  styleUrl: './report-configuration.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportConfigurationComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly toastService = inject(ToastService);
  private readonly clientVendorService = inject(ClientVendorService);
  private readonly reportConfigService = inject(ReportConfigurationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isLoading = signal(false);
  readonly isEditing = signal(false);
  readonly isSaving = signal(false);
  readonly vendors = signal<FuelStationVendorDropdownItem[]>([]);
  readonly isVendorsLoading = signal(false);

  readonly vendorOptions = computed<CommonDropdownOption[]>(() =>
    this.vendors().map((vendor) => ({
      id: vendor.id,
      name: vendor.name || `Vendor #${vendor.id}`,
    }))
  );

  readonly periodOptions: readonly CommonDropdownOption[] = [
    { id: 'monthly', name: 'Monthly' },
    { id: 'quarterly', name: 'Quarterly' },
  ];

  private initialConfigData: ReportSettingsData = {
    vat_start_date: '',
    vat_payment_partner_id: null,
    vat_period_type: 'monthly',
    vat_filing_deadline_days: null,
    gst_start_date: '',
    gst_payment_partner_id: null,
    gst_period_type: 'monthly',
    gst_filing_deadline_days: null,
  };

  readonly reportConfigForm = this.formBuilder.group({
    vat_start_date: [''],
    vat_payment_partner_id: [null as number | null],
    vat_period_type: ['monthly'],
    vat_filing_deadline_days: [null as number | null],
    gst_start_date: [''],
    gst_payment_partner_id: [null as number | null],
    gst_period_type: ['monthly'],
    gst_filing_deadline_days: [null as number | null],
  });

  ngOnInit(): void {
    this.reportConfigForm.disable();
    this.loadVendors();
    this.loadConfiguration();
  }

  toggleEdit(): void {
    if (!this.isEditing()) {
      this.isEditing.set(true);
      this.reportConfigForm.enable();
      this.reportConfigForm.markAsUntouched();
    }
  }

  cancelEdit(): void {
    this.isEditing.set(false);
    this.reportConfigForm.disable();
    this.populateForm(this.initialConfigData);
    this.reportConfigForm.markAsUntouched();
  }

  saveSettings(): void {
    const formValue = this.reportConfigForm.getRawValue();
    const payload: UpdateReportSettingsPayload = {};

    for (const prefix of ['vat', 'gst'] as const) {
      const startDateKey = `${prefix}_start_date` as const;
      const partnerKey = `${prefix}_payment_partner_id` as const;
      const periodKey = `${prefix}_period_type` as const;
      const deadlineKey = `${prefix}_filing_deadline_days` as const;

      const currentStartDate = formValue[startDateKey] || null;
      const initialStartDate = this.initialConfigData[startDateKey] || null;
      if (currentStartDate !== initialStartDate) {
        payload[startDateKey] = currentStartDate;
      }

      const currentPartnerId = formValue[partnerKey] ? Number(formValue[partnerKey]) : 0;
      const initialPartnerId = this.initialConfigData[partnerKey]
        ? Number(this.initialConfigData[partnerKey])
        : 0;
      if (currentPartnerId !== initialPartnerId) {
        payload[partnerKey] = currentPartnerId;
      }

      const currentPeriodType = formValue[periodKey] || null;
      const initialPeriodType = this.initialConfigData[periodKey] || null;
      if (currentPeriodType !== initialPeriodType) {
        payload[periodKey] = currentPeriodType;
      }

      const rawDeadline = formValue[deadlineKey];
      const currentDeadlineDays =
        rawDeadline !== null && rawDeadline !== undefined && (rawDeadline as unknown) !== ''
          ? Number(rawDeadline)
          : null;
      const initialRawDeadline = this.initialConfigData[deadlineKey];
      const initialDeadlineDays =
        initialRawDeadline !== null && initialRawDeadline !== undefined
          ? Number(initialRawDeadline)
          : null;
      if (currentDeadlineDays !== initialDeadlineDays) {
        payload[deadlineKey] = currentDeadlineDays;
      }
    }

    if (Object.keys(payload).length === 0) {
      this.toastService.info('No changes detected');
      return;
    }

    this.isSaving.set(true);
    this.reportConfigService
      .updateReportSettings(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSaving.set(false);
          if (response?.status) {
            if (response.data) {
              this.initialConfigData = this.normalizeSettingsData(response.data);
              this.populateForm(this.initialConfigData);
            } else {
              this.initialConfigData = {
                ...this.initialConfigData,
                ...payload,
              };
            }
            this.isEditing.set(false);
            this.reportConfigForm.disable();
            this.toastService.success(response?.message || 'Report settings updated successfully');
          } else {
            this.toastService.error(response?.message || 'Failed to update report settings');
          }
        },
        error: (error) => {
          this.isSaving.set(false);
          this.toastService.error(error?.error?.message || 'Failed to update report settings');
        },
      });
  }

  private loadVendors(): void {
    this.isVendorsLoading.set(true);
    this.clientVendorService
      .getVendorDropdownList()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isVendorsLoading.set(false);
          if (response?.status && response?.data) {
            this.vendors.set(response.data);
          }
        },
        error: () => {
          this.isVendorsLoading.set(false);
        },
      });
  }

  private loadConfiguration(): void {
    this.isLoading.set(true);
    this.reportConfigService
      .getReportSettings()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response?.status && response?.data) {
            const data = response.data.record || response.data;
            this.initialConfigData = this.normalizeSettingsData(data);
            this.populateForm(this.initialConfigData);
          }
        },
        error: (error) => {
          this.isLoading.set(false);
          this.toastService.error(error?.error?.message || 'Failed to load report settings');
        },
      });
  }

  private normalizeSettingsData(data: ReportSettingsData): ReportSettingsData {
    return {
      vat_start_date: this.formatDateForInput(data.vat_start_date),
      vat_payment_partner_id:
        data.vat_payment_partner_id !== undefined && data.vat_payment_partner_id !== null
          ? Number(data.vat_payment_partner_id)
          : null,
      vat_period_type: data.vat_period_type || 'monthly',
      vat_filing_deadline_days:
        data.vat_filing_deadline_days !== undefined && data.vat_filing_deadline_days !== null
          ? Number(data.vat_filing_deadline_days)
          : null,
      gst_start_date: this.formatDateForInput(data.gst_start_date),
      gst_payment_partner_id:
        data.gst_payment_partner_id !== undefined && data.gst_payment_partner_id !== null
          ? Number(data.gst_payment_partner_id)
          : null,
      gst_period_type: data.gst_period_type || 'monthly',
      gst_filing_deadline_days:
        data.gst_filing_deadline_days !== undefined && data.gst_filing_deadline_days !== null
          ? Number(data.gst_filing_deadline_days)
          : null,
    };
  }

  private populateForm(data: ReportSettingsData): void {
    this.reportConfigForm.patchValue({
      vat_start_date: data.vat_start_date || '',
      vat_payment_partner_id: data.vat_payment_partner_id,
      vat_period_type: data.vat_period_type || 'monthly',
      vat_filing_deadline_days: data.vat_filing_deadline_days,
      gst_start_date: data.gst_start_date || '',
      gst_payment_partner_id: data.gst_payment_partner_id,
      gst_period_type: data.gst_period_type || 'monthly',
      gst_filing_deadline_days: data.gst_filing_deadline_days,
    });
  }

  private formatDateForInput(dateStr?: string | null): string {
    if (!dateStr) {
      return '';
    }
    const cleanDate = dateStr.split('T')[0];
    return cleanDate || '';
  }
}
