import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, forkJoin, take } from 'rxjs';
import { ToastService } from '../../../../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../../../../shared/components/common-dropdown/common-dropdown.component';
import { IndustryProductListItem } from '../../../../../../products/pages/products-page/products-page.model';
import { TaxDropdownItem } from '../../../data-template.model';
import { DataTemplateProductsService } from '../products-tab.service';

@Component({
  selector: 'app-add-edit-template-product-modal',
  templateUrl: './add-edit-product-modal.component.html',
  styleUrls: ['./add-edit-product-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditTemplateProductModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly fb = inject(FormBuilder);
  private readonly productService = inject(DataTemplateProductsService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() product: IndustryProductListItem | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);
  readonly isTaxesLoading = signal(false);
  readonly taxesLoadFailed = signal(false);
  readonly purchaseTaxDropdownOptions = signal<CommonDropdownOption[]>([]);
  readonly salesTaxDropdownOptions = signal<CommonDropdownOption[]>([]);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    price: [0, [Validators.required, Validators.min(0)]],
    available_quantity: [0, [Validators.required, Validators.min(0)]],
    purchase_tax_ids: [[] as number[], [Validators.required]],
    sales_tax_ids: [[] as number[], [Validators.required]],
  });

  get isEditMode(): boolean {
    return this.product !== null;
  }

  ngOnInit(): void {
    this.loadTaxes();

    if (this.product) {
      const pTaxes = this.extractTaxIds(this.product.purchase_tax_ids);
      const sTaxes = this.extractTaxIds(this.product.sales_tax_ids);

      this.originalData = JSON.parse(JSON.stringify({
        name: this.product.name ?? '',
        price: Number(this.product.price) || 0,
        available_quantity: Number(this.product.available_quantity) || 0,
        purchase_tax_ids: pTaxes,
        sales_tax_ids: sTaxes,
      }));

      this.form.patchValue({
        name: this.product.name ?? '',
        price: Number(this.product.price) || 0,
        available_quantity: Number(this.product.available_quantity) || 0,
        purchase_tax_ids: pTaxes,
        sales_tax_ids: sTaxes,
      });
      this.loadFormDetails(this.product.id);
    }
  }

  private loadFormDetails(productId: number): void {
    if (!Number.isFinite(productId) || productId <= 0) return;

    this.productService
      .getIndustryProductForm(productId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          const data = response.data;
          if (response.status === false || !data) {
            this.toastService.error(response.message || 'Failed to load product template');
            return;
          }

          const quantity = data.available_quantity ?? data.industry_available_quantity ?? 0;
          const pTaxes = this.extractTaxIds(data.purchase_tax_ids);
          const sTaxes = this.extractTaxIds(data.sales_tax_ids);

          this.originalData = JSON.parse(JSON.stringify({
            name: data.name ?? '',
            price: Number(data.price) || 0,
            available_quantity: Number(quantity) || 0,
            purchase_tax_ids: pTaxes,
            sales_tax_ids: sTaxes,
          }));

          this.form.patchValue({
            name: data.name ?? '',
            price: Number(data.price) || 0,
            available_quantity: Number(quantity) || 0,
            purchase_tax_ids: pTaxes,
            sales_tax_ids: sTaxes,
          });
          if (this.product) {
            this.product = {
              ...this.product,
              name: data.name ?? '',
              price: Number(data.price) || 0,
              available_quantity: Number(quantity) || 0,
              purchase_tax_ids: data.purchase_tax_ids,
              sales_tax_ids: data.sales_tax_ids,
            };
          }
        },
        error: (err) => {
          this.toastService.error(err?.error?.message || 'Failed to load product template');
        },
      });
  }

  loadTaxes(): void {
    if (this.isTaxesLoading()) return;
    this.isTaxesLoading.set(true);
    this.taxesLoadFailed.set(false);

    forkJoin({
      purchase: this.productService.getClientTaxDropdownListTemplate('bills'),
      sales: this.productService.getClientTaxDropdownListTemplate('sales'),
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

    if (this.isEditMode && this.product) {
      const updatePayload: any = { id: this.product.id };

      const newName = val.name.trim();
      const origName = String(this.originalData['name'] ?? '').trim();
      if (newName !== origName) {
        updatePayload.name = newName;
      }

      const newPrice = Number(val.price);
      const origPrice = Number(this.originalData['price'] ?? 0);
      if (Number.isFinite(newPrice) && newPrice !== origPrice) {
        updatePayload.price = newPrice;
      }

      const newQty = Number(val.available_quantity);
      const origQty = Number(this.originalData['available_quantity'] ?? 0);
      if (Number.isFinite(newQty) && newQty !== origQty) {
        updatePayload.available_quantity = newQty;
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
      this.productService
        .updateIndustryProduct(updatePayload)
        .pipe(
          take(1),
          finalize(() => this.isSubmitting.set(false)),
        )
        .subscribe({
          next: (res) => {
            if (res.status) {
              this.toastService.success(res.message || 'Product template updated successfully');
              this.activeModal.close(true);
            } else {
              this.toastService.error(res.message || 'Failed to update product template');
            }
          },
          error: (err) => {
            this.toastService.error(err?.error?.message || 'Failed to update product template');
          },
        });
    } else {
      this.productService
        .createIndustryProduct({
          name: val.name.trim(),
          price: Number(val.price),
          available_quantity: Number(val.available_quantity),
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
              this.toastService.success(res.message || 'Product template created successfully');
              this.activeModal.close(true);
            } else {
              this.toastService.error(res.message || 'Failed to create product template');
            }
          },
          error: (err) => {
            this.toastService.error(err?.error?.message || 'Failed to create product template');
          },
        });
    }
  }
}
