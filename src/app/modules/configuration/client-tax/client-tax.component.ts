import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../shared/components/search-bar/app-search-bar.component';
import { AddEditClientTaxComponent } from './add-edit-client-tax/add-edit-client-tax.component';
import { GetClientTaxListPayload, ClientTaxListItem } from './client-tax.model';
import { ClientTaxService } from './client-tax.service';

@Component({
  selector: 'app-client-tax',
  templateUrl: './client-tax.component.html',
  styleUrls: ['./client-tax.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientTaxComponent implements OnInit {
  private readonly clientTaxService = inject(ClientTaxService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly topbarService = inject(TopbarService);

  readonly taxes = signal<ClientTaxListItem[]>([]);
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
    this.loadClientTaxList();
    this.topbarService.industryChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.currentPage.set(1);
        this.loadClientTaxList();
      });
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
    this.loadClientTaxList();
  }

  onPageSizeChange(size: number): void {
    if (size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  addUpdateTax(tax?: ClientTaxListItem): void {
    this.openTaxModal(tax ?? null);
  }

  private openTaxModal(tax: ClientTaxListItem | null = null): void {
    const modalRef = this.modalService.open(AddEditClientTaxComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.tax = tax;

    modalRef.result.then((saved) => {
      if (saved) {
        this.loadClientTaxList();
      }
    }).catch(() => { });
  }

  openDeleteConfirm(tax: ClientTaxListItem): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Delete Tax';
    modalRef.componentInstance.message = `Are you sure you want to delete ${tax.name}?`;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.cancelLabel = 'Cancel';
    modalRef.componentInstance.variant = 'danger';
    modalRef.componentInstance.iconName = 'trash-2';

    modalRef.result.then((confirmed) => {
      if (confirmed) {
        this.deleteTax(tax.id);
      }
    }).catch(() => { });
  }

  private deleteTax(taxId: number): void {
    this.isLoading.set(true);
    this.clientTaxService.deleteClientTax(taxId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (!response.status) {
          this.toastService.error(response.message?.trim() || 'Failed to delete tax');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Tax deleted successfully');
        this.loadClientTaxList();
      },
      error: (error: Error) => {
        this.isLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to delete tax');
      },
    });
  }

  private loadTaxTypeDropdown(): void {
    this.isTaxTypeLoading.set(true);
    this.clientTaxService
      .getTaxTypeDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isTaxTypeLoading.set(false);
          if (response?.status) {
            const options: CommonDropdownOption[] = [];
            for (const item of response.data ?? []) {
              options.push({ id: item.id, name: item.name });
            }
            this.taxTypeOptions.set(options);
          } else {
            this.taxTypeOptions.set([]);
          }
        },
        error: () => {
          this.isTaxTypeLoading.set(false);
          this.taxTypeOptions.set([]);
        },
      });
  }

  private loadClientTaxList(): void {
    this.isLoading.set(true);

    const payload: GetClientTaxListPayload = {
      page: this.currentPage(),
      limit: this.pageSize() === this.allPageSize ? -1 : this.pageSize(),
    };

    const search = this.searchQuery().trim();
    if (search) {
      payload.search_word = search;
      payload.column = this.selectedSearchField();
    }

    const typeId = this.selectedTypeId();
    if (typeId !== null) {
      payload.type_id = typeId;
    }

    this.clientTaxService
      .getClientTaxList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response.status) {
            this.taxes.set(response.data ?? []);
            this.totalRecords.set(response.total_records ?? (response.data ? response.data.length : 0));
          } else {
            this.taxes.set([]);
            this.totalRecords.set(0);
          }
        },
        error: (error: Error) => {
          this.isLoading.set(false);
          this.taxes.set([]);
          this.totalRecords.set(0);
          this.toastService.error(error.message?.trim() || 'Failed to load taxes');
        },
      });
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadClientTaxList();
  }
}
