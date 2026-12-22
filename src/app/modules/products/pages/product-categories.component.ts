import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '../../../core/services/toast.service';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import { ProductCategoryItem, ProductsService } from '../products.service';

@Component({
  selector: 'app-product-categories',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="main-section">
      <header class="header">
        <div class="d-flex align-items-center">
          <span class="page-header-icon" aria-hidden="true">
            <img src="assets/products/product.png" alt="Categories" class="breadcrumb-icon" />
          </span>
          <h2 class="font-display ms-2">Product Categories</h2>
        </div>

        <div class="d-flex justify-content-end gap-2">
          <app-search-bar [value]="searchQuery()" placeholder="Search categories..."
            ariaLabel="Search Product Categories" variant="bordered" [compact]="true"
            (valueChange)="onSearch($event)" (clearClick)="onSearch('')" />
          <button type="button" class="create-btn" (click)="openCreate()">
            <app-icon name="plus" [size]="18"></app-icon>
            <span>Add Category</span>
          </button>
        </div>
      </header>

      <div class="mt-3">
        @if (isLoading() && categories().length === 0) {
        <app-loader [centered]="true"></app-loader>
        } @else {
        <div class="table-wrap">
          <table class="w-100" aria-label="Product Categories Table">
            <thead>
              <tr>
                <th scope="col" style="width:60px;">#</th>
                <th scope="col">Category Name</th>
                <th scope="col">Code</th>
                <th scope="col">Income Account</th>
                <th scope="col">Expense Account</th>
                <th scope="col">Inventory Account</th>
                <th scope="col" class="list-actions-head" style="width:120px;">Action</th>
              </tr>
            </thead>
            <tbody>
              @if (categories().length === 0) {
              <tr>
                <td colspan="7" class="empty-text">No Product Categories Configured Yet.</td>
              </tr>
              } @else {
              @for (cat of categories(); track cat.id; let i = $index) {
              <tr class="list-table-row list-fade" [style.animation-delay.ms]="i * 30">
                <td class="list-number-cell">{{ i + 1 }}</td>
                <td class="list-primary-cell">{{ cat.name }}</td>
                <td>{{ cat.code || '-' }}</td>
                <td>{{ cat.income_account_name || '-' }}</td>
                <td>{{ cat.expense_account_name || '-' }}</td>
                <td>{{ cat.inventory_account_name || '-' }}</td>
                <td class="list-actions-cell">
                  <div class="list-actions-wrapper">
                    <button type="button" class="list-edit-btn" (click)="openEdit(cat)" aria-label="Edit category">
                      <app-icon name="pencil" [size]="15"></app-icon>
                    </button>
                    <button type="button" class="list-delete-btn" (click)="remove(cat.id)" aria-label="Delete category">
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
          {{ editingId() ? 'Edit Product Category' : 'Add Product Category' }}
        </h3>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.875rem;">
          <div>
            <label class="form-label fw-semibold" style="font-size:13px;">Category Name *</label>
            <input type="text" class="form-control" [value]="name()" (input)="name.set($any($event.target).value)" placeholder="e.g. Electronics" />
          </div>
          <div>
            <label class="form-label fw-semibold" style="font-size:13px;">Code</label>
            <input type="text" class="form-control" [value]="code()" (input)="code.set($any($event.target).value)" placeholder="e.g. ELEC" />
          </div>
          <div style="grid-column:1 / -1;">
            <label class="form-label fw-semibold" style="font-size:13px;">Income Account</label>
            <select class="form-select" [value]="incomeAccountId() ?? ''" (change)="incomeAccountId.set($any($event.target).value ? +$any($event.target).value : null)">
              <option value="">-- Select Income Account --</option>
              @for (acc of accounts(); track acc.id) {
              <option [value]="acc.id">{{ acc.code ? acc.code + ' - ' : '' }}{{ acc.name }}</option>
              }
            </select>
          </div>
          <div style="grid-column:1 / -1;">
            <label class="form-label fw-semibold" style="font-size:13px;">Expense Account</label>
            <select class="form-select" [value]="expenseAccountId() ?? ''" (change)="expenseAccountId.set($any($event.target).value ? +$any($event.target).value : null)">
              <option value="">-- Select Expense Account --</option>
              @for (acc of accounts(); track acc.id) {
              <option [value]="acc.id">{{ acc.code ? acc.code + ' - ' : '' }}{{ acc.name }}</option>
              }
            </select>
          </div>
          <div style="grid-column:1 / -1;">
            <label class="form-label fw-semibold" style="font-size:13px;">Inventory Account</label>
            <select class="form-select" [value]="inventoryAccountId() ?? ''" (change)="inventoryAccountId.set($any($event.target).value ? +$any($event.target).value : null)">
              <option value="">-- Select Inventory Account --</option>
              @for (acc of accounts(); track acc.id) {
              <option [value]="acc.id">{{ acc.code ? acc.code + ' - ' : '' }}{{ acc.name }}</option>
              }
            </select>
          </div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:0.75rem; margin-top:1.25rem;">
          <button type="button" class="btn btn-outline-secondary" [disabled]="isSaving()" (click)="isFormOpen.set(false)">Cancel</button>
          <button type="button" class="create-btn" [disabled]="isSaving()" (click)="save()">
            {{ isSaving() ? 'Saving...' : 'Save Category' }}
          </button>
        </div>
      </div>
    </div>
    }
  `,
})
export class ProductCategoriesComponent implements OnInit {
  private readonly productsService = inject(ProductsService);
  private readonly toastService = inject(ToastService);
  private readonly topbarService = inject(TopbarService);
  private readonly destroyRef = inject(DestroyRef);

  readonly categories = signal<ProductCategoryItem[]>([]);
  readonly accounts = signal<{ id: number; name: string; code?: string }[]>([]);
  readonly searchQuery = signal('');
  readonly isLoading = signal(false);
  readonly isFormOpen = signal(false);
  readonly isSaving = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly name = signal('');
  readonly code = signal('');
  readonly incomeAccountId = signal<number | null>(null);
  readonly expenseAccountId = signal<number | null>(null);
  readonly inventoryAccountId = signal<number | null>(null);

  ngOnInit(): void {
    this.loadCategories();
    this.loadAccounts();
    this.topbarService.branchChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.loadCategories());
    this.topbarService.industryChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.loadCategories());
  }

  onSearch(val: string): void {
    this.searchQuery.set(val);
    this.loadCategories();
  }

  loadCategories(): void {
    this.isLoading.set(true);
    this.productsService.getCategoryList(this.searchQuery().trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.categories.set(res.status ? (res.data ?? []) : []);
      },
      error: () => this.isLoading.set(false),
    });
  }

  loadAccounts(): void {
    this.productsService.getAccountDropdown().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => this.accounts.set(res.status ? (res.data ?? []) : []),
    });
  }

  openCreate(): void {
    this.editingId.set(null);
    this.name.set('');
    this.code.set('');
    this.incomeAccountId.set(null);
    this.expenseAccountId.set(null);
    this.inventoryAccountId.set(null);
    this.isFormOpen.set(true);
  }

  openEdit(cat: ProductCategoryItem): void {
    this.editingId.set(cat.id);
    this.name.set(cat.name || '');
    this.code.set(cat.code || '');
    this.incomeAccountId.set(cat.income_account_id ?? null);
    this.expenseAccountId.set(cat.expense_account_id ?? null);
    this.inventoryAccountId.set(cat.inventory_account_id ?? null);
    this.isFormOpen.set(true);
  }

  save(): void {
    if (!this.name().trim()) {
      this.toastService.error('Category name is required');
      return;
    }
    this.isSaving.set(true);
    const payload = {
      name: this.name().trim(),
      code: this.code().trim() || null,
      income_account_id: this.incomeAccountId(),
      expense_account_id: this.expenseAccountId(),
      inventory_account_id: this.inventoryAccountId(),
    };
    const editId = this.editingId();
    const req$ = editId ? this.productsService.updateCategory({ id: editId, ...payload }) : this.productsService.createCategory(payload);
    req$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        if (!res.status) {
          this.toastService.error(res.message || 'Failed to save category');
          return;
        }
        this.toastService.success(res.message || 'Category saved');
        this.isFormOpen.set(false);
        this.loadCategories();
      },
      error: (err: Error) => {
        this.isSaving.set(false);
        this.toastService.error(err.message || 'Failed to save category');
      },
    });
  }

  remove(id: number): void {
    this.productsService.deleteCategory(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        if (!res.status) {
          this.toastService.error(res.message || 'Failed to delete category');
          return;
        }
        this.toastService.success(res.message || 'Category deleted');
        this.loadCategories();
      },
    });
  }
}
