import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../../shared/components/search-bar/app-search-bar.component';
import { AddEditAdminTaxComponent } from './add-edit-admin-tax/add-edit-admin-tax.component';
import { GetTaxListPayload, TaxListItem } from './tax.model';
import { TaxService } from './tax.service';

@Component({
  selector: 'app-tax',
  templateUrl: './tax.component.html',
  styleUrls: ['./tax.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaxComponent implements OnInit {
  private readonly taxService = inject(TaxService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);

  readonly taxes = signal<TaxListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Name', value: 'name' },
    { label: 'Percentage', value: 'percentage' },
  ];

  readonly isTaxTypeLoading = signal(false);
  readonly selectedTypeId = signal<number | null>(null);
  readonly taxTypeOptions = signal<CommonDropdownOption[]>([]);

  readonly isFilterVisible = signal(true);

  ngOnInit(): void {
    this.loadTaxTypeDropdown();
    this.loadTaxList();
  }

  toggleFilterVisibility(): void {
    this.isFilterVisible.update((visible) => !visible);
  }

  onSearchInput(value: string): void {
    this.searchQuery.set(value);
  }

  onSearchSubmit(value: string): void {
    this.searchQuery.set(value);
    this.resetAndLoad();
  }

  onSearchClear(): void {
    this.searchQuery.set('');
    this.resetAndLoad();
  }

  onTaxTypeFilterChange(typeId: number | string | null): void {
    if (typeId === null || typeId === '') {
      this.selectedTypeId.set(null);
    } else {
      this.selectedTypeId.set(Number(typeId));
    }
    this.resetAndLoad();
  }

  onSearchFieldChange(field: string): void {
    this.selectedSearchField.set(field);
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (page === this.currentPage()) return;
    this.currentPage.set(page);
    this.loadTaxList();
  }

  onPageSizeChange(size: number): void {
    if (size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  addUpdateTax(tax?: TaxListItem): void {
    this.openTaxModal(tax ?? null);
  }

  private openTaxModal(tax: TaxListItem | null = null): void {
    const modalRef = this.modalService.open(AddEditAdminTaxComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.tax = tax;
    modalRef.result.then((saved) => saved && this.loadTaxList()).catch(() => { });
  }

  openDeleteConfirm(tax: TaxListItem): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Tax?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = tax.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.result.then((confirmed) => confirmed && this.deleteTax(tax.id)).catch(() => { });
  }

  private loadTaxTypeDropdown(): void {
    this.isTaxTypeLoading.set(true);
    this.taxService
      .getTaxTypeDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isTaxTypeLoading.set(false);
          const taxTypeList = Array.isArray(response?.data) ? response.data : [];
          const options: CommonDropdownOption[] = [];
          for (const taxType of taxTypeList) {
            options.push({
              id: taxType.id,
              name: taxType.name,
              value: taxType.id,
            });
          }
          this.taxTypeOptions.set(options);
        },
        error: (err) => {
          this.isTaxTypeLoading.set(false);
          this.taxTypeOptions.set([]);
          this.toastService.error(err?.error?.message || 'Failed to load tax types');
        },
      });
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadTaxList();
  }

  private loadTaxList(): void {
    const payload: GetTaxListPayload = {
      page: this.currentPage(),
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();

    const searchWord = this.searchQuery().trim();
    const column = this.selectedSearchField()?.trim();
    if (searchWord && column) {
      payload.search_word = searchWord;
      payload.column = column;
    }

    if (this.selectedTypeId() !== null) {
      payload.type_id = this.selectedTypeId();
    }

    this.isLoading.set(true);
    this.taxService.getTaxList(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (!response.status) {
          this.taxes.set([]);
          this.totalRecords.set(0);
          this.toastService.error(response.message?.trim() || 'Failed to load taxes');
          return;
        }

        const taxes = Array.isArray(response.data) ? response.data : [];
        this.taxes.set(taxes);
        this.totalRecords.set(Number.isFinite(response.total_records) ? Number(response.total_records) : taxes.length);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.taxes.set([]);
        this.totalRecords.set(0);
        this.toastService.error(err?.error?.message || 'Failed to load taxes');
      },
    });
  }

  private deleteTax(taxId: number): void {
    if (!Number.isFinite(taxId) || taxId <= 0) {
      this.toastService.error('Tax ID not found');
      return;
    }

    this.taxService.deleteTax(taxId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (!response.status) {
          this.toastService.error(response.message?.trim() || 'Failed to delete tax');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Tax deleted successfully');
        this.loadTaxList();
      },
      error: (err) => {
        this.toastService.error(err?.error?.message || 'Failed to delete tax');
      },
    });
  }
}
