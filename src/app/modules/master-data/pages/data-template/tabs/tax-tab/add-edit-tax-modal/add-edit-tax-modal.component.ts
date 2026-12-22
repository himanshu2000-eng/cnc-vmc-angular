import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { ToastService } from '../../../../../../../core/services/toast.service';
import {
  ClientTaxListItem,
  ClientTaxTypeDropdownItem,
  CreateClientTaxPayload,
  UpdateClientTaxPayload,
} from '../../../../../../configuration/client-tax/client-tax.model';
import { DataTemplateTaxService } from '../tax-tab.service';

@Component({
  selector: 'app-add-edit-template-tax-modal',
  templateUrl: './add-edit-tax-modal.component.html',
  styleUrls: ['./add-edit-tax-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditTemplateTaxModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly fb = inject(FormBuilder);
  private readonly taxService = inject(DataTemplateTaxService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() tax: ClientTaxListItem | null = null;

  readonly isSubmitting = signal(false);
  readonly taxTypeOptions = signal<ClientTaxTypeDropdownItem[]>([]);
  readonly isTaxTypeDropdownLoading = signal(false);
  readonly taxTypeDropdownLoaded = signal(false);
  readonly taxTypeDropdownLoadFailed = signal(false);

  private readonly formRevision = signal(0);
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    percentage: [null as number | null, [Validators.min(0)]],
    type_id: [null as number | null, [Validators.required, Validators.min(1)]],
    is_active: [true],
    is_vat: [false],
    min_unit_tax: [null as number | null, [Validators.min(0)]],
  });

  readonly isActive = computed(() => {
    this.formRevision();
    return this.toActiveFlag(this.form.controls.is_active.value);
  });

  readonly isVat = computed(() => {
    this.formRevision();
    return this.form.controls.is_vat.value === true;
  });

  get isEditMode(): boolean {
    return this.tax !== null;
  }

  ngOnInit(): void {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.formRevision.update((revision) => revision + 1);
    });
    this.loadTaxTypeDropdown();

    if (!this.tax) return;

    this.form.patchValue({
      name: this.tax.name ?? '',
      percentage: this.tax.percentage !== undefined && this.tax.percentage !== null ? Number(this.tax.percentage) : null,
      type_id: this.tax.type_id ?? null,
      is_active: this.toActiveFlag(this.tax.is_active),
      is_vat: this.tax.is_vat === true,
      min_unit_tax: this.tax.min_unit_tax !== undefined && this.tax.min_unit_tax !== null ? Number(this.tax.min_unit_tax) : null,
    });
    this.formRevision.update((revision) => revision + 1);
    this.loadFormDetails(this.tax.id);
  }

  loadTaxTypeDropdown(): void {
    if (this.isTaxTypeDropdownLoading()) return;
    this.isTaxTypeDropdownLoading.set(true);
    this.taxTypeDropdownLoadFailed.set(false);

    this.taxService
      .getTaxTypeDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isTaxTypeDropdownLoading.set(false);
          this.taxTypeOptions.set(res?.data ?? []);
          this.taxTypeDropdownLoaded.set(true);
        },
        error: () => {
          this.isTaxTypeDropdownLoading.set(false);
          this.taxTypeDropdownLoadFailed.set(true);
        },
      });
  }

  ensureTaxTypeOptions(): void {
    if (!this.taxTypeDropdownLoaded() && !this.isTaxTypeDropdownLoading()) {
      this.loadTaxTypeDropdown();
    }
  }

  toggleActiveStatus(): void {
    this.form.controls.is_active.setValue(!this.toActiveFlag(this.form.controls.is_active.value));
    this.form.controls.is_active.markAsDirty();
    this.formRevision.update((revision) => revision + 1);
  }

  toggleVat(): void {
    this.form.controls.is_vat.setValue(!this.form.controls.is_vat.value);
    this.form.controls.is_vat.markAsDirty();
    this.formRevision.update((revision) => revision + 1);
  }

  close(): void {
    this.activeModal.dismiss();
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const val = this.form.getRawValue();
    const name = val.name.trim();
    const percentage = Number(val.percentage || 0);
    const typeId = Number(val.type_id);
    const isActive = this.toActiveFlag(val.is_active);
    const isVat = val.is_vat === true;
    const minUnitTax = Number(val.min_unit_tax || 0);

    if (this.isEditMode && this.tax) {
      const payload: UpdateClientTaxPayload = {
        id: this.tax.id,
      };

      const initialName = (this.tax.name ?? '').trim();
      if (name !== initialName) {
        payload.name = name;
      }

      const initialPercentage = Number(this.tax.percentage || 0);
      if (percentage !== initialPercentage) {
        payload.percentage = percentage;
      }

      const initialTypeId = this.tax.type_id ? Number(this.tax.type_id) : 0;
      if (typeId !== initialTypeId) {
        payload.type_id = typeId;
      }

      const initialIsActive = this.toActiveFlag(this.tax.is_active);
      if (isActive !== initialIsActive) {
        payload.is_active = isActive;
      }

      const initialIsVat = this.tax.is_vat === true;
      if (isVat !== initialIsVat) {
        payload.is_vat = isVat;
      }

      const initialMinUnitTax = Number(this.tax.min_unit_tax || 0);
      if (minUnitTax !== initialMinUnitTax) {
        payload.min_unit_tax = minUnitTax;
      }

      if (Object.keys(payload).length <= 1) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.isSubmitting.set(true);

      this.taxService
        .updateClientTax(payload)
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.isSubmitting.set(false);
            if (res.status) {
              this.toastService.success(res.message || 'Tax template updated successfully');
              this.activeModal.close(true);
            } else {
              this.toastService.error(res.message || 'Failed to update tax template');
            }
          },
          error: (err) => {
            this.isSubmitting.set(false);
            this.toastService.error(err?.error?.message || 'Failed to update tax template');
          },
        });
    } else {
      const payload: CreateClientTaxPayload = {
        name,
        percentage,
        type_id: typeId,
        is_active: isActive,
        is_vat: isVat,
        min_unit_tax: minUnitTax,
      };

      this.taxService
        .createClientTax(payload)
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.isSubmitting.set(false);
            if (res.status) {
              this.toastService.success(res.message || 'Tax template created successfully');
              this.activeModal.close(true);
            } else {
              this.toastService.error(res.message || 'Failed to create tax template');
            }
          },
          error: (err) => {
            this.isSubmitting.set(false);
            this.toastService.error(err?.error?.message || 'Failed to create tax template');
          },
        });
    }
  }

  private toActiveFlag(value: unknown): boolean {
    if (value === false || value === 0 || value === '0' || value === 'false') return false;
    return true;
  }

  private loadFormDetails(taxId: number): void {
    if (!Number.isFinite(taxId) || taxId <= 0) return;

    this.taxService
      .getClientTaxForm(taxId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          const raw = Array.isArray(response.data) ? response.data[0] : response.data;
          if (response.status === false || !raw || typeof raw !== 'object') return;

          const isActive = this.toActiveFlag(raw.is_active);
          this.form.patchValue({
            ...(typeof raw.name === 'string' ? { name: raw.name } : {}),
            ...(raw.percentage !== undefined && raw.percentage !== null
              ? { percentage: Number(raw.percentage) }
              : {}),
            ...(raw.type_id !== undefined && raw.type_id !== null ? { type_id: Number(raw.type_id) } : {}),
            is_active: isActive,
            ...(typeof raw.is_vat === 'boolean' ? { is_vat: raw.is_vat } : {}),
            ...(raw.min_unit_tax !== undefined
              ? { min_unit_tax: raw.min_unit_tax !== null ? Number(raw.min_unit_tax) : null }
              : {}),
          });
          this.formRevision.update((revision) => revision + 1);

          if (this.tax) {
            this.tax = {
              ...this.tax,
              ...(typeof raw.name === 'string' ? { name: raw.name } : {}),
              ...(raw.percentage !== undefined && raw.percentage !== null
                ? { percentage: Number(raw.percentage) }
                : {}),
              ...(raw.type_id !== undefined && raw.type_id !== null ? { type_id: Number(raw.type_id) } : {}),
              ...(typeof raw.type_name === 'string' ? { type_name: raw.type_name } : {}),
              is_active: isActive,
              ...(typeof raw.is_vat === 'boolean' ? { is_vat: raw.is_vat } : {}),
              ...(raw.min_unit_tax !== undefined
                ? { min_unit_tax: raw.min_unit_tax !== null ? Number(raw.min_unit_tax) : null }
                : {}),
            };
          }
        },
      });
  }
}
