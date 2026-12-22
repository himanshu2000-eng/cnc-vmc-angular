import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS } from '../../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../../shared/components/search-bar/app-search-bar.component';
import {
  AccountAccountListItem,
  AccountAccountListRequest,
} from './chart-of-accounts.model';
import { ClientChartOfAccountsService } from './chart-of-accounts.service';
import { AddEditClientChartOfAccountsComponent } from './add-edit-chart-of-accounts/add-edit-chart-of-accounts.component';

@Component({
  selector: 'app-client-chart-of-accounts',
  standalone: false,
  templateUrl: './chart-of-accounts.component.html',
  styleUrl: './chart-of-accounts.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientChartOfAccountsComponent implements OnInit {
  private readonly accountService = inject(ClientChartOfAccountsService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly modalService = inject(NgbModal);
  private readonly authService = inject(AuthService);

  readonly canManageAccounts = this.authService.canManageClientChartOfAccounts;
  readonly accountsList = signal<AccountAccountListItem[]>([]);
  readonly isAccountListLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Name', value: 'name' },
    { label: 'Code', value: 'code' },
  ];

  ngOnInit(): void {
    this.getAccountsList();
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

  onSearchFieldChange(field: string): void {
    this.selectedSearchField.set(field);
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (this.isAccountListLoading() || page === this.currentPage() || page < 1) return;
    this.currentPage.set(page);
    this.getAccountsList();
  }

  onPageSizeChange(size: number): void {
    if (this.isAccountListLoading() || size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  openCreateModal(): void {
    if (!this.canManageAccounts()) return;
    this.openAccountModal(null);
  }

  openEditModal(account: AccountAccountListItem): void {
    if (!this.canManageAccounts()) return;
    this.openAccountModal(account);
  }

  openDeleteConfirm(account: AccountAccountListItem): void {
    if (!this.canManageAccounts()) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Delete Account';
    modalRef.componentInstance.message = `Are you sure you want to delete "${account.name}"? This action cannot be undone.`;
    modalRef.componentInstance.confirmBtnText = 'Delete';
    modalRef.componentInstance.confirmBtnClass = 'btn-danger';

    modalRef.result
      .then((result) => {
        if (result === true) {
          this.deleteAccount(account.id);
        }
      })
      .catch(() => {});
  }

  private deleteAccount(recordId: number): void {
    this.accountService
      .deleteAccount(recordId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (!response.status) {
            this.toastService.error(response.message?.trim() || 'Failed to delete account');
            return;
          }
          this.toastService.success(response.message?.trim() || 'Account deleted successfully');
          this.getAccountsList();
        },
        error: (error: Error) => {
          this.toastService.error(error.message?.trim() || 'Failed to delete account');
        },
      });
  }

  private openAccountModal(account: AccountAccountListItem | null): void {
    const modalRef = this.modalService.open(AddEditClientChartOfAccountsComponent, {
      backdrop: 'static',
      centered: true,
      keyboard: false,
    });

    modalRef.componentInstance.account = account;

    modalRef.result
      .then((saved) => {
        if (saved) {
          this.getAccountsList();
        }
      })
      .catch(() => {});
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.getAccountsList();
  }

  private getAccountsList(): void {
    this.isAccountListLoading.set(true);

    const payload: AccountAccountListRequest = {
      page: this.currentPage(),
      limit: this.pageSize() === -1 ? this.totalRecords() : this.pageSize(),
    };

    const search = this.searchQuery().trim();
    if (search) {
      payload.column = this.selectedSearchField();
      payload.search_word = search;
    }

    this.accountService
      .getAccountList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isAccountListLoading.set(false);
          if (!response.status) {
            this.toastService.error(response.message?.trim() || 'Failed to load accounts');
            this.accountsList.set([]);
            this.totalRecords.set(0);
            return;
          }

          const records = Array.isArray(response.data) ? response.data : [];
          this.accountsList.set(records);
          this.totalRecords.set(response.total_records ?? records.length);
        },
        error: (error: Error) => {
          this.isAccountListLoading.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to load accounts');
          this.accountsList.set([]);
          this.totalRecords.set(0);
        },
      });
  }
}
