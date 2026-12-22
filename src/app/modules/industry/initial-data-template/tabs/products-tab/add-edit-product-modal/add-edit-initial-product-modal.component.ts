import { ChangeDetectionStrategy, Component, Input, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../../../shared/components/common-dropdown/common-dropdown.component';
import { InitialProduct, InitialTax } from '../../../initial-data-template.model';
import { InitialDataTemplateStore } from '../../../initial-data-template.store';

@Component({
  selector: 'app-add-edit-initial-product-modal',
  templateUrl: './add-edit-initial-product-modal.component.html',
  styleUrls: ['./add-edit-initial-product-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditInitialProductModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly toastService = inject(ToastService);

  @Input() product: InitialProduct | null = null;

  readonly isSubmitting = signal(false);

  readonly form = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    price: [0, [Validators.required, Validators.min(0)]],
    available_quantity: [0, [Validators.required, Validators.min(0)]],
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
    return this.product !== null;
  }

  ngOnInit(): void {
    if (!this.product) return;
    this.form.patchValue({
      name: this.product.name ?? '',
      price: Number(this.product.price) || 0,
      available_quantity: Number(this.product.available_quantity) || 0,
      purchase_tax_ids: this.product.purchase_tax_ids ?? [],
      sales_tax_ids: this.product.sales_tax_ids ?? [],
    });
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
    this.templateStore.saveProduct({
      id: this.product?.id ?? null,
      name: formValue.name,
      price: Number(formValue.price),
      available_quantity: Number(formValue.available_quantity),
      color_code: this.product?.color_code ?? null,
      purchase_tax_ids: formValue.purchase_tax_ids,
      sales_tax_ids: formValue.sales_tax_ids,
    });
    this.isSubmitting.set(false);
    this.toastService.success(
      this.isEditMode ? 'Product template updated successfully' : 'Product template created successfully',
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
