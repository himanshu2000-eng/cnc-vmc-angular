import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { finalize, take } from 'rxjs';
import { ToastService } from '../../../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../../../shared/components/common-dropdown/common-dropdown.component';
import { InitialFuelType, InitialTax } from '../../../initial-data-template.model';
import { InitialDataTemplateService } from '../../../initial-data-template.service';
import { InitialDataTemplateStore } from '../../../initial-data-template.store';

@Component({
  selector: 'app-add-edit-initial-fuel-modal',
  templateUrl: './add-edit-initial-fuel-modal.component.html',
  styleUrls: ['./add-edit-initial-fuel-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditInitialFuelModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly templateService = inject(InitialDataTemplateService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() fuel: InitialFuelType | null = null;

  readonly isSubmitting = signal(false);
  readonly isUnitsLoading = signal(false);
  readonly unitOptions = signal<CommonDropdownOption[]>([]);

  readonly form = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    unit_id: [null as number | null, [Validators.required]],
    is_cng: [false],
    color_code: [''],
    purchase_tax_ids: [[] as number[]],
    sales_tax_ids: [[] as number[]],
  });

  readonly purchaseTaxDropdownOptions = computed(() =>
    this.mapTaxOptions(this.templateStore.template().taxes.filter((tax) => this.isPurchaseTax(tax))),
  );

  readonly salesTaxDropdownOptions = computed(() =>
    this.mapTaxOptions(this.templateStore.template().taxes.filter((tax) => !this.isPurchaseTax(tax))),
  );

  get isEditMode(): boolean {
    return this.fuel !== null;
  }

  ngOnInit(): void {
    this.loadUnits();

    if (!this.fuel) return;
    this.form.patchValue({
      name: this.fuel.name ?? '',
      unit_id: this.fuel.unit_id ?? null,
      is_cng: Boolean(this.fuel.is_cng),
      color_code: this.fuel.color_code || '',
      purchase_tax_ids: this.fuel.purchase_tax_ids ?? [],
      sales_tax_ids: this.fuel.sales_tax_ids ?? [],
    });
  }

  loadUnits(): void {
    this.isUnitsLoading.set(true);
    this.templateService
      .getUnitDropdownTemplate()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef), finalize(() => this.isUnitsLoading.set(false)))
      .subscribe((response) => this.unitOptions.set(response.data ?? []));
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

    const formValue = this.form.getRawValue();
    this.isSubmitting.set(true);
    this.templateStore.saveFuel({
      id: this.fuel?.id ?? null,
      name: formValue.name,
      unit_id: formValue.unit_id,
      is_cng: Boolean(formValue.is_cng),
      color_code: formValue.color_code,
      purchase_tax_ids: formValue.purchase_tax_ids,
      sales_tax_ids: formValue.sales_tax_ids,
    });
    this.isSubmitting.set(false);
    this.toastService.success(
      this.isEditMode ? 'Fuel template updated successfully' : 'Fuel template created successfully',
    );
    this.activeModal.close(true);
  }

  private isPurchaseTax(tax: InitialTax): boolean {
    const typeName = tax.type_name?.toLowerCase() ?? '';
    if (typeName.includes('purchase')) return true;
    if (typeName.includes('sales')) return false;
    return tax.type_id === 2;
  }

  private mapTaxOptions(taxes: InitialTax[]): CommonDropdownOption[] {
    return taxes
      .filter((tax) => Number(tax.id) > 0 && Boolean(tax.name?.trim()))
      .map((tax) => ({
        id: tax.id,
        name: tax.name,
        subtitle: `${Number(tax.percentage)}%`,
      }));
  }
}
