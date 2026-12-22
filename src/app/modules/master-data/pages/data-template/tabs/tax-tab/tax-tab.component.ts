import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../../../../shared/components/search-bar/app-search-bar.component';
import { ClientTaxListItem, GetClientTaxListPayload } from '../../../../../configuration/client-tax/client-tax.model';
import { DataTemplateTaxService } from './tax-tab.service';
import { AddEditTemplateTaxModalComponent } from './add-edit-tax-modal/add-edit-tax-modal.component';

@Component({
  selector: 'app-data-template-tax-tab',
  templateUrl: './tax-tab.component.html',
  styleUrls: ['./tax-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTemplateTaxTabComponent implements OnInit {
  private readonly taxService = inject(DataTemplateTaxService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);

  readonly taxes = signal<ClientTaxListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  ngOnInit(): void {
    this.loadTaxList();
  }

  loadTaxList(): void {
    this.isLoading.set(true);
    const payload: GetClientTaxListPayload = {
      page: this.currentPage(),
      search_word: this.searchQuery().trim() || null,
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();

    this.taxService
      .getClientTaxList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          if (res?.status) {
            this.taxes.set(res.data ?? []);
            this.totalRecords.set(res.total_records ?? res.data?.length ?? 0);
          } else {
            this.taxes.set([]);
            this.totalRecords.set(0);
          }
        },
        error: (err) => {
          this.isLoading.set(false);
          this.taxes.set([]);
          this.totalRecords.set(0);
          this.toastService.error(err?.error?.message || 'Failed to load tax templates');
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
    this.loadTaxList();
  }

  onPageSizeChange(size: number): void {
    if (size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadTaxList();
  }

  addUpdateTax(tax?: ClientTaxListItem): void {
    const modalRef = this.modalService.open(AddEditTemplateTaxModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.tax = tax ?? null;
    modalRef.result.then((saved) => saved && this.loadTaxList()).catch(() => {});
  }

  openDeleteConfirm(tax: ClientTaxListItem): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Tax Template?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = tax.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) this.confirmDelete(tax.id);
      })
      .catch(() => {});
  }

  private confirmDelete(id: number): void {
    this.taxService
      .deleteClientTax(id)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (res?.status) {
            this.toastService.success(res.message || 'Tax template deleted successfully');
            this.loadTaxList();
          } else {
            this.toastService.error(res?.message || 'Failed to delete tax template');
          }
        },
        error: (err) => {
          this.toastService.error(err?.error?.message || 'Failed to delete tax template');
        },
      });
  }
}
