import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, forkJoin, take } from 'rxjs';
import { ToastService } from '../../../../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../../../../shared/components/common-dropdown/common-dropdown.component';
import { FuelTypeListItem } from '../../../../../../products/pages/products-page/products-page.model';
import { TaxDropdownItem } from '../../../data-template.model';
import { DataTemplateFuelService } from '../fuel-tab.service';

@Component({
  selector: 'app-add-edit-template-fuel-modal',
  templateUrl: './add-edit-fuel-modal.component.html',
  styleUrls: ['./add-edit-fuel-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditTemplateFuelModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly fb = inject(FormBuilder);
  private readonly fuelService = inject(DataTemplateFuelService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() fuel: FuelTypeListItem | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);
  readonly isTaxesLoading = signal(false);
  readonly taxesLoadFailed = signal(false);
  readonly purchaseTaxDropdownOptions = signal<CommonDropdownOption[]>([]);
  readonly salesTaxDropdownOptions = signal<CommonDropdownOption[]>([]);
  readonly isUnitsLoading = signal(false);
  readonly unitOptions = signal<CommonDropdownOption[]>([]);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    unit_id: [null as number | null, [Validators.required]],
    is_cng: [false],
    color_code: [''],
    purchase_tax_ids: [[] as number[], [Validators.required]],
    sales_tax_ids: [[] as number[], [Validators.required]],
  });

  get isEditMode(): boolean {
    return this.fuel !== null;
  }

  ngOnInit(): void {
    this.loadTaxes();
    this.loadUnits();

    if (this.fuel) {
      const pTaxes = this.extractTaxIds(this.fuel.purchase_tax_ids);
      const sTaxes = this.extractTaxIds(this.fuel.sales_tax_ids);
      const color = this.fuel.color_code || this.fuel.color || '';
      const unitId = this.fuel.unit_id ?? null;
      const isCng = Boolean(this.fuel.is_cng);

      this.originalData = JSON.parse(JSON.stringify({
        name: this.fuel.name ?? '',
        unit_id: unitId,
        is_cng: isCng,
        color_code: color,
        purchase_tax_ids: pTaxes,
        sales_tax_ids: sTaxes,
      }));

      this.form.patchValue({
        name: this.fuel.name ?? '',
        unit_id: unitId,
        is_cng: isCng,
        color_code: color,
        purchase_tax_ids: pTaxes,
        sales_tax_ids: sTaxes,
      });
      this.loadFormDetails(this.fuel.id);
    }
  }

  private loadFormDetails(fuelId: number): void {
    if (!Number.isFinite(fuelId) || fuelId <= 0) return;

    this.fuelService
      .getFuelTypeForm(fuelId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          const data = response.data;
          if (response.status === false || !data) {
            this.toastService.error(response.message || 'Failed to load fuel template');
            return;
          }

          const pTaxes = this.extractTaxIds(data.purchase_tax_ids);
          const sTaxes = this.extractTaxIds(data.sales_tax_ids);
          const color = data.color_code || this.form.controls.color_code.value;
          const unitId = data.unit_id ?? null;
          const isCng = data.is_cng !== undefined ? Boolean(data.is_cng) : Boolean(this.fuel?.is_cng);

          this.originalData = JSON.parse(JSON.stringify({
            name: data.name ?? '',
            unit_id: unitId,
            is_cng: isCng,
            color_code: color,
            purchase_tax_ids: pTaxes,
            sales_tax_ids: sTaxes,
          }));

          this.form.patchValue({
            name: data.name ?? '',
            unit_id: unitId,
            is_cng: isCng,
            color_code: color,
            purchase_tax_ids: pTaxes,
            sales_tax_ids: sTaxes,
          });
          if (this.fuel) {
            this.fuel = {
              ...this.fuel,
              name: data.name ?? '',
              unit_id: unitId,
              color_code: data.color_code || this.fuel.color_code,
              purchase_tax_ids: data.purchase_tax_ids,
              sales_tax_ids: data.sales_tax_ids,
            };
          }
        },
        error: (err) => {
          this.toastService.error(err?.error?.message || 'Failed to load fuel template');
        },
      });
  }

  loadTaxes(): void {
    if (this.isTaxesLoading()) return;
    this.isTaxesLoading.set(true);
    this.taxesLoadFailed.set(false);

    forkJoin({
      purchase: this.fuelService.getClientTaxDropdownListTemplate('bills'),
      sales: this.fuelService.getClientTaxDropdownListTemplate('sales'),
    })
      .pipe(
        take(1),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isTaxesLoading.set(false)),
      )
      .subscribe({
        next: ({ purchase, sales }) => {
          if (purchase.status === false) {
            this.toastService.error(purchase.message || 'Failed to load taxes');
            this.purchaseTaxDropdownOptions.set([]);
          } else {
            this.purchaseTaxDropdownOptions.set(this.mapTaxOptions(purchase.data));
          }

          if (sales.status === false) {
            this.toastService.error(sales.message || 'Failed to load taxes');
            this.salesTaxDropdownOptions.set([]);
          } else {
            this.salesTaxDropdownOptions.set(this.mapTaxOptions(sales.data));
          }
        },
        error: (err) => {
          this.taxesLoadFailed.set(true);
          this.toastService.error(err?.error?.message || 'Failed to load taxes');
        },
      });
  }

  loadUnits(): void {
    this.isUnitsLoading.set(true);
    this.fuelService
      .getUnitDropdownTemplate()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef), finalize(() => this.isUnitsLoading.set(false)))
      .subscribe((response) => this.unitOptions.set(response.data ?? []));
  }

  private mapTaxOptions(taxes: TaxDropdownItem[] | undefined): CommonDropdownOption[] {
    return (taxes ?? [])
      .filter((tax) => Number(tax.id) > 0 && Boolean(tax.name?.trim()))
      .map((tax) => ({
        id: tax.id,
        name: tax.name,
        subtitle:
          tax.percentage !== null && tax.percentage !== undefined ? `${Number(tax.percentage)}%` : undefined,
      }));
  }

  private extractTaxIds(taxes: unknown): number[] {
    if (!Array.isArray(taxes)) return [];
    return taxes.map((t) => (typeof t === 'object' && t !== null ? Number(t.id ?? t.tax_id) : Number(t))).filter(Boolean);
  }

  onPurchaseTaxesSelected(ids: (string | number)[]): void {
    this.form.controls.purchase_tax_ids.setValue(ids.map(Number));
  }

  onSalesTaxesSelected(ids: (string | number)[]): void {
    this.form.controls.sales_tax_ids.setValue(ids.map(Number));
  }

  close(): void {
    this.activeModal.dismiss();
  }

  submit(event?: Event): void {
    event?.preventDefault();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const val = this.form.getRawValue();

    if (this.isEditMode && this.fuel) {
      const updatePayload: any = { id: this.fuel.id };

      const newName = val.name.trim();
      const origName = String(this.originalData['name'] ?? '').trim();
      if (newName !== origName) {
        updatePayload.name = newName;
      }

      if (val.unit_id !== this.originalData['unit_id']) {
        updatePayload.unit_id = val.unit_id;
      }

      if (Boolean(val.is_cng) !== Boolean(this.originalData['is_cng'])) {
        updatePayload.is_cng = Boolean(val.is_cng);
      }

      const newColor = (val.color_code || '').trim().toLowerCase();
      const origColor = String(this.originalData['color_code'] ?? '').trim().toLowerCase();
      if (newColor !== origColor) {
        updatePayload.color_code = val.color_code;
      }

      const newPTaxes = [...val.purchase_tax_ids].sort((a, b) => a - b);
      const origPTaxes = this.extractTaxIds(this.originalData['purchase_tax_ids']).sort((a, b) => a - b);
      if (newPTaxes.length !== origPTaxes.length || newPTaxes.some((id, idx) => id !== origPTaxes[idx])) {
        updatePayload.purchase_tax_ids = val.purchase_tax_ids;
      }

      const newSTaxes = [...val.sales_tax_ids].sort((a, b) => a - b);
      const origSTaxes = this.extractTaxIds(this.originalData['sales_tax_ids']).sort((a, b) => a - b);
      if (newSTaxes.length !== origSTaxes.length || newSTaxes.some((id, idx) => id !== origSTaxes[idx])) {
        updatePayload.sales_tax_ids = val.sales_tax_ids;
      }

      if (Object.keys(updatePayload).length <= 1) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.isSubmitting.set(true);
      this.fuelService
        .updateFuelType(updatePayload)
        .pipe(
          take(1),
          finalize(() => this.isSubmitting.set(false)),
        )
        .subscribe({
          next: (res) => {
            if (res.status) {
              this.toastService.success(res.message || 'Fuel template updated successfully');
              this.activeModal.close(true);
            } else {
              this.toastService.error(res.message || 'Failed to update fuel template');
            }
          },
          error: (err) => {
            this.toastService.error(err?.error?.message || 'Failed to update fuel template');
          },
        });
    } else {
      this.fuelService
        .createFuelType({
          name: val.name.trim(),
          unit_id: Number(val.unit_id),
          is_cng: Boolean(val.is_cng),
          color_code: val.color_code,
          purchase_tax_ids: val.purchase_tax_ids,
          sales_tax_ids: val.sales_tax_ids,
        })
        .pipe(
          take(1),
          finalize(() => this.isSubmitting.set(false)),
        )
        .subscribe({
          next: (res) => {
            if (res.status) {
              this.toastService.success(res.message || 'Fuel template created successfully');
              this.activeModal.close(true);
            } else {
              this.toastService.error(res.message || 'Failed to create fuel template');
            }
          },
          error: (err) => {
            this.toastService.error(err?.error?.message || 'Failed to create fuel template');
          },
        });
    }
  }
}
