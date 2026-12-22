import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../../../../shared/components/search-bar/app-search-bar.component';
import { GetTemplateAccountListPayload, TemplateAccountListItem } from './chart-of-accounts-tab.model';
import { DataTemplateChartOfAccountsService } from './chart-of-accounts-tab.service';
import { AddEditTemplateChartOfAccountsModalComponent } from './add-edit-chart-of-accounts-modal/add-edit-chart-of-accounts-modal.component';

@Component({
  selector: 'app-data-template-chart-of-accounts-tab',
  templateUrl: './chart-of-accounts-tab.component.html',
  styleUrls: ['./chart-of-accounts-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTemplateChartOfAccountsTabComponent implements OnInit {
  private readonly accountService = inject(DataTemplateChartOfAccountsService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);

  readonly accounts = signal<TemplateAccountListItem[]>([]);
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
    { label: 'Code', value: 'code' },
  ];

  ngOnInit(): void {
    this.loadAccountsList();
  }

  loadAccountsList(): void {
    this.isLoading.set(true);
    const payload: GetTemplateAccountListPayload = {
      page: this.currentPage(),
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();

    const search = this.searchQuery().trim();
    if (search) {
      payload.column = this.selectedSearchField();
      payload.search_word = search;
    }

    this.accountService
      .getAccountList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          if (res?.status) {
            const records = Array.isArray(res.data) ? res.data : [];
            this.accounts.set(records);
            this.totalRecords.set(res.total_records ?? records.length);
          } else {
            this.accounts.set([]);
            this.totalRecords.set(0);
          }
        },
        error: (err) => {
          this.isLoading.set(false);
          this.accounts.set([]);
          this.totalRecords.set(0);
          this.toastService.error(err?.error?.message || err?.message || 'Failed to load chart of accounts templates');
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

  onSearchFieldChange(field?: string): void {
    if (field) {
      this.selectedSearchField.set(field);
    }
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (page === this.currentPage()) return;
    this.currentPage.set(page);
    this.loadAccountsList();
  }

  onPageSizeChange(size: number): void {
    if (size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadAccountsList();
  }

  addUpdateAccount(account?: TemplateAccountListItem): void {
    const modalRef = this.modalService.open(AddEditTemplateChartOfAccountsModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.account = account ?? null;
    modalRef.result.then((saved) => saved && this.loadAccountsList()).catch(() => {});
  }

  openDeleteConfirm(account: TemplateAccountListItem): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Account Template?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = account.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) this.confirmDelete(account.id);
      })
      .catch(() => {});
  }

  private confirmDelete(id: number): void {
    this.accountService
      .deleteAccount(id)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (res?.status) {
            this.toastService.success(res.message || 'Account template deleted successfully');
            this.loadAccountsList();
          } else {
            this.toastService.error(res?.message || 'Failed to delete account template');
          }
        },
        error: (err) => {
          this.toastService.error(err?.error?.message || 'Failed to delete account template');
        },
      });
  }
}
