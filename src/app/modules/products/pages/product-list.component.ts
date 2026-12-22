import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import { ProductCategoryItem, ProductsService, RetailProductItem } from '../products.service';

@Component({
  selector: 'app-product-list',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="main-section">
      <header class="header">
        <div class="d-flex align-items-center">
          <span class="page-header-icon" aria-hidden="true">
            <img src="assets/products/product.png" alt="Products" class="breadcrumb-icon" />
          </span>
          <h2 class="font-display ms-2">Products</h2>
        </div>

        <div class="d-flex justify-content-end gap-2">
          <app-search-bar [value]="searchQuery()" placeholder="Search products..."
            ariaLabel="Search Products" variant="bordered" [compact]="true"
            (valueChange)="onSearch($event)" (clearClick)="onSearch('')" />
          <button type="button" class="create-btn" (click)="openCreate()">
            <app-icon name="plus" [size]="18"></app-icon>
            <span>Add Product</span>
          </button>
        </div>
      </header>

      <div class="mt-3">
        @if (isLoading() && products().length === 0) {
        <app-loader [centered]="true"></app-loader>
        } @else {
        <div class="table-wrap">
          <table class="w-100" aria-label="Products Table">
            <thead>
              <tr>
                <th scope="col" style="width:60px;">#</th>
                <th scope="col">Product Name</th>
                <th scope="col">SKU</th>
                <th scope="col">Category</th>
                <th scope="col">Price</th>
                <th scope="col">Stock</th>
                <th scope="col">Income / Expense Account</th>
                <th scope="col" class="list-actions-head" style="width:120px;">Action</th>
              </tr>
            </thead>
            <tbody>
              @if (products().length === 0) {
              <tr>
                <td colspan="8" class="empty-text">No Products Found For Active Branch.</td>
              </tr>
              } @else {
              @for (prod of products(); track prod.id; let i = $index) {
              <tr class="list-table-row list-fade" [style.animation-delay.ms]="i * 30">
                <td class="list-number-cell">{{ i + 1 }}</td>
                <td class="list-primary-cell">{{ prod.name }}</td>
                <td>{{ prod.sku || '-' }}</td>
                <td>{{ prod.category_name || '-' }}</td>
                <td>{{ prod.price ?? 0 }}</td>
                <td>{{ prod.quantity ?? 0 }}</td>
                <td>{{ prod.income_account_name || '-' }} / {{ prod.expense_account_name || '-' }}</td>
                <td class="list-actions-cell">
                  <div class="list-actions-wrapper">
                    <button type="button" class="list-edit-btn" (click)="openStockMoves(prod.id)" aria-label="Stock moves" title="Stock Moves">
                      <app-icon name="history" [size]="15"></app-icon>
                    </button>
                    <button type="button" class="list-edit-btn" (click)="openEdit(prod)" aria-label="Edit product">
                      <app-icon name="pencil" [size]="15"></app-icon>
                    </button>
                    <button type="button" class="list-delete-btn" (click)="remove(prod.id)" aria-label="Delete product">
                      <app-icon name="trash-2" [size]="15"></app-icon>
                    </button>
                  </div>
                </td>
              </tr>
              }
              }
            </tbody>
          </table>
        </div>
        }
      </div>
    </div>

    @if (isFormOpen()) {
    <div class="confirm-overlay" (click)="isFormOpen.set(false)">
      <div class="confirm-dialog" style="max-width:560px; width:95%; text-align:left;" (click)="$event.stopPropagation()">
        <button type="button" class="confirm-dialog-close-btn" (click)="isFormOpen.set(false)" [disabled]="isSaving()" aria-label="Close">
          <app-icon name="x" [size]="18"></app-icon>
        </button>
        <h3 style="margin:0 0 1rem; font-size:1.125rem; font-weight:700; color:#041E42;">
          {{ editingId() ? 'Edit Product' : 'Add Product' }}
        </h3>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.875rem;">
          <div>
            <label class="form-label fw-semibold" style="font-size:13px;">Product Name *</label>
            <input type="text" class="form-control" [value]="name()" (input)="name.set($any($event.target).value)" placeholder="Product name" />
          </div>
          <div>
            <label class="form-label fw-semibold" style="font-size:13px;">SKU / Code</label>
            <input type="text" class="form-control" [value]="sku()" (input)="sku.set($any($event.target).value)" placeholder="SKU" />
          </div>
          <div style="grid-column:1 / -1;">
            <label class="form-label fw-semibold" style="font-size:13px;">Product Category (Sets Accounting Accounts)</label>
            <select class="form-select" [value]="categoryId() ?? ''" (change)="categoryId.set($any($event.target).value ? +$any($event.target).value : null)">
              <option value="">-- Select Category --</option>
              @for (cat of categories(); track cat.id) {
              <option [value]="cat.id">{{ cat.name }}</option>
              }
            </select>
          </div>
          <div>
            <label class="form-label fw-semibold" style="font-size:13px;">Sale Price</label>
            <input type="number" class="form-control" [value]="price()" (input)="price.set(+$any($event.target).value)" />
          </div>
          <div>
            <label class="form-label fw-semibold" style="font-size:13px;">Available Qty</label>
            <input type="number" class="form-control" [value]="quantity()" (input)="quantity.set(+$any($event.target).value)" />
          </div>
          <div style="grid-column:1 / -1;">
            <label class="form-label fw-semibold" style="font-size:13px;">Average Cost</label>
            <input type="number" class="form-control" [value]="averageCost()" (input)="averageCost.set(+$any($event.target).value)" />
          </div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:0.75rem; margin-top:1.25rem;">
          <button type="button" class="btn btn-outline-secondary" [disabled]="isSaving()" (click)="isFormOpen.set(false)">Cancel</button>
          <button type="button" class="create-btn" [disabled]="isSaving()" (click)="save()">
            {{ isSaving() ? 'Saving...' : 'Save Product' }}
          </button>
        </div>
      </div>
    </div>
    }
  `,
})
export class ProductListComponent implements OnInit {
  private readonly productsService = inject(ProductsService);
  private readonly toastService = inject(ToastService);
  private readonly topbarService = inject(TopbarService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly products = signal<RetailProductItem[]>([]);
  readonly categories = signal<ProductCategoryItem[]>([]);
  readonly searchQuery = signal('');
  readonly isLoading = signal(false);
  readonly isFormOpen = signal(false);
  readonly isSaving = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly name = signal('');
  readonly sku = signal('');
  readonly categoryId = signal<number | null>(null);
  readonly price = signal(0);
  readonly quantity = signal(0);
  readonly averageCost = signal(0);

  ngOnInit(): void {
    this.loadProducts();
    this.loadCategories();
    this.topbarService.branchChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.loadProducts();
      this.loadCategories();
    });
    this.topbarService.industryChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.loadProducts();
      this.loadCategories();
    });
  }

  onSearch(val: string): void {
    this.searchQuery.set(val);
    this.loadProducts();
  }

  loadProducts(): void {
    this.isLoading.set(true);
    this.productsService.getProductList(this.searchQuery().trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.products.set(res.status ? (res.data ?? []) : []);
      },
      error: () => this.isLoading.set(false),
    });
  }

  loadCategories(): void {
    this.productsService.getCategoryDropdown().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => this.categories.set(res.status ? (res.data ?? []) : []),
    });
  }

  openStockMoves(productId: number): void {
    void this.router.navigate(['/products/stock-moves', productId]);
  }

  openCreate(): void {
    this.editingId.set(null);
    this.name.set('');
    this.sku.set('');
    this.categoryId.set(null);
    this.price.set(0);
    this.quantity.set(0);
    this.averageCost.set(0);
    this.isFormOpen.set(true);
  }

  openEdit(prod: RetailProductItem): void {
    this.editingId.set(prod.id);
    this.name.set(prod.name || '');
    this.sku.set(prod.sku || '');
    this.categoryId.set(prod.category_id ?? null);
    this.price.set(Number(prod.price ?? 0));
    this.quantity.set(Number(prod.quantity ?? 0));
    this.averageCost.set(Number(prod.average_cost ?? 0));
    this.isFormOpen.set(true);
  }

  save(): void {
    if (!this.name().trim()) {
      this.toastService.error('Product name is required');
      return;
    }
    this.isSaving.set(true);
    const payload = {
      name: this.name().trim(),
      sku: this.sku().trim() || null,
      category_id: this.categoryId(),
      price: this.price(),
      available_quantity: this.quantity(),
      average_cost: this.averageCost(),
    };
    const editId = this.editingId();
    const req$ = editId ? this.productsService.updateProduct({ id: editId, ...payload }) : this.productsService.createProduct(payload);
    req$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        if (!res.status) {
          this.toastService.error(res.message || 'Failed to save product');
          return;
        }
        this.toastService.success(res.message || 'Product saved');
        this.isFormOpen.set(false);
        this.loadProducts();
      },
      error: (err: Error) => {
        this.isSaving.set(false);
        this.toastService.error(err.message || 'Failed to save product');
      },
    });
  }

  remove(id: number): void {
    this.productsService.deleteProduct(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        if (!res.status) {
          this.toastService.error(res.message || 'Failed to delete product');
          return;
        }
        this.toastService.success(res.message || 'Product deleted');
        this.loadProducts();
      },
    });
  }
}
