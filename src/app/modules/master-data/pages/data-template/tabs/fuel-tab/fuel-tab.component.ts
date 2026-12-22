import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../../../../shared/components/search-bar/app-search-bar.component';
import { FuelTypeListItem, GetFuelTypeListPayload } from '../../../../../products/pages/products-page/products-page.model';
import { DataTemplateFuelService } from './fuel-tab.service';
import { AddEditTemplateFuelModalComponent } from './add-edit-fuel-modal/add-edit-fuel-modal.component';

@Component({
  selector: 'app-data-template-fuel-tab',
  templateUrl: './fuel-tab.component.html',
  styleUrls: ['./fuel-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTemplateFuelTabComponent implements OnInit {
  private readonly fuelService = inject(DataTemplateFuelService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);

  readonly fuelTypes = signal<FuelTypeListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  ngOnInit(): void {
    this.loadFuelList();
  }

  loadFuelList(): void {
    this.isLoading.set(true);
    const payload: GetFuelTypeListPayload = {
      page: this.currentPage(),
      column: 'name',
      search_word: this.searchQuery().trim() || null,
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();

    this.fuelService
      .getFuelTypeList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          if (res?.status) {
            this.fuelTypes.set(res.data ?? []);
            this.totalRecords.set(res.total_records ?? res.data?.length ?? 0);
          } else {
            this.fuelTypes.set([]);
            this.totalRecords.set(0);
          }
        },
        error: (err) => {
          this.isLoading.set(false);
          this.fuelTypes.set([]);
          this.totalRecords.set(0);
          this.toastService.error(err?.error?.message || 'Failed to load fuel templates');
        },
      });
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

  onSearchFieldChange(): void {
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (page === this.currentPage()) return;
    this.currentPage.set(page);
    this.loadFuelList();
  }

  onPageSizeChange(size: number): void {
    if (size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadFuelList();
  }

  addUpdateFuel(fuel?: FuelTypeListItem): void {
    const modalRef = this.modalService.open(AddEditTemplateFuelModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.fuel = fuel ?? null;
    modalRef.result.then((saved) => saved && this.loadFuelList()).catch(() => {});
  }

  openDeleteConfirm(fuel: FuelTypeListItem): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Fuel Template?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = fuel.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) this.confirmDelete(fuel.id);
      })
      .catch(() => {});
  }

  private confirmDelete(id: number): void {
    this.fuelService
      .deleteFuelType(id)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (res?.status) {
            this.toastService.success(res.message || 'Fuel template deleted successfully');
            this.loadFuelList();
          } else {
            this.toastService.error(res?.message || 'Failed to delete fuel template');
          }
        },
        error: (err) => {
          this.toastService.error(err?.error?.message || 'Failed to delete fuel template');
        },
      });
  }
}
