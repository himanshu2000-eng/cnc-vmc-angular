import { ChangeDetectionStrategy, Component, Injector, computed, inject, signal } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../shared/components/confirm-modal/confirm-modal.component';
import { SearchFieldOption } from '../../../../../shared/components/search-bar/app-search-bar.component';
import { InitialAccount } from '../../initial-data-template.model';
import { InitialDataTemplateStore } from '../../initial-data-template.store';
import { AddEditInitialChartOfAccountsModalComponent } from './add-edit-chart-of-accounts-modal/add-edit-initial-chart-of-accounts-modal.component';

@Component({
  selector: 'app-initial-chart-of-accounts-tab',
  templateUrl: './initial-chart-of-accounts-tab.component.html',
  styleUrls: ['./initial-chart-of-accounts-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InitialChartOfAccountsTabComponent {
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly injector = inject(Injector);

  readonly searchQuery = signal('');
  readonly appliedSearch = signal('');
  readonly selectedSearchField = signal('all');
  readonly searchFields: SearchFieldOption[] = [
    { label: 'All', value: 'all' },
    { label: 'Code', value: 'code' },
    { label: 'Name', value: 'name' },
  ];

  readonly filteredAccounts = computed(() => {
    const query = this.appliedSearch().trim().toLowerCase();
    const accounts = this.templateStore.template().chart_of_accounts || [];
    if (!query) return accounts;
    const field = this.selectedSearchField();
    return accounts.filter((account) => {
      const matchCode = (account.code || '').toLowerCase().includes(query);
      const matchName = (account.name || '').toLowerCase().includes(query);
      const matchType = (account.account_type_name || '').toLowerCase().includes(query);
      if (field === 'code') return matchCode;
      if (field === 'name') return matchName;
      return matchCode || matchName || matchType;
    });
  });

  onSearchInput(value: string): void {
    this.searchQuery.set(value);
  }

  onSearchFieldChange(field: string): void {
    this.selectedSearchField.set(field || 'all');
  }

  onSearchSubmit(value: string): void {
    this.searchQuery.set(value);
    this.appliedSearch.set(value);
  }

  onSearchClear(): void {
    this.searchQuery.set('');
    this.appliedSearch.set('');
  }

  addUpdateAccount(account?: InitialAccount): void {
    const modalRef = this.modalService.open(AddEditInitialChartOfAccountsModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
      injector: this.injector,
    });
    modalRef.componentInstance.account = account ?? null;
  }

  openDeleteConfirm(account: InitialAccount): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Account?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = account.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (!confirmed) return;
        this.templateStore.deleteAccount(account.id);
        this.toastService.success('Account deleted successfully');
      })
      .catch(() => {});
  }
}
