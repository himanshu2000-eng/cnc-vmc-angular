import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { extractApiErrorMessage, isApiSuccess } from '../../../../core/utils/api-error.util';
import { ToastService } from '../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../../shared/components/search-bar/app-search-bar.component';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { DateRangeUtcResult } from '../../../../shared/utils/date.util';
import { ENTITY_LINK_ORIGIN_KEY, EntityLinkOrigin } from '../../../../shared/utils/entity-route.util';
import { AddEditJournalEntryModalComponent } from './add-edit-journal-entry-modal/add-edit-journal-entry-modal.component';
import {
  ClientJournalEntryItem,
  GetClientAccountJournalEntryListRequest,
} from './journal-entries.model';
import { ClientJournalEntriesService } from './journal-entries.service';

@Component({
  selector: 'app-client-journal-entries',
  standalone: false,
  templateUrl: './journal-entries.component.html',
  styleUrl: './journal-entries.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientJournalEntriesComponent implements OnInit {
  private readonly journalEntriesService = inject(ClientJournalEntriesService);
  private readonly toastService = inject(ToastService);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly router = inject(Router);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);

  readonly journalEntries = signal<ClientJournalEntryItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('number');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;

  readonly searchFields: SearchFieldOption[] = [
    { label: 'Number', value: 'number' },
    { label: 'Partner', value: 'partner' },
  ];

  readonly statusOptions = signal<CommonDropdownOption[]>([]);
  readonly isStatusLoading = signal(false);
  readonly selectedStatusIds = signal<number[]>([]);
  readonly dateFilterFrom = signal<string | null>(null);
  readonly dateFilterTo = signal<string | null>(null);

  readonly isFilterVisible = signal(true);

  ngOnInit(): void {
    this.loadStatusDropdown();
    this.loadJournalEntries();
  }

  toggleFilterVisibility(): void {
    this.isFilterVisible.update((visible) => !visible);
  }

  openCreateModal(): void {
    const modalRef = this.modalService.open(AddEditJournalEntryModalComponent, {
      backdrop: 'static',
      centered: true,
      size: 'xl',
      keyboard: false,
    });

    modalRef.result
      .then((saved: boolean) => {
        if (saved) {
          this.resetAndLoad();
        }
      })
      .catch(() => {});
  }

  isJournalEntry(entry: ClientJournalEntryItem): boolean {
    return (entry.entry_category || '').trim().toLowerCase() === 'journal_entry';
  }

  isDraft(status: string | null | undefined): boolean {
    return (status || '').trim().toLowerCase() === 'draft';
  }

  canShowJournalListActions(entry: ClientJournalEntryItem): boolean {
    return this.isJournalEntry(entry) && this.isDraft(entry.status);
  }

  openEditModal(entry: ClientJournalEntryItem): void {
    const moveId = this.commonHelper.getRecordId(entry.id);
    if (!moveId || !this.canShowJournalListActions(entry)) return;

    this.journalEntriesService
      .getJournalEntryDetails(moveId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (!isApiSuccess(response) || !response.data) {
            this.toastService.error(
              extractApiErrorMessage(response, 'Failed to load journal entry'),
            );
            return;
          }

          const modalRef = this.modalService.open(AddEditJournalEntryModalComponent, {
            backdrop: 'static',
            centered: true,
            size: 'xl',
            keyboard: false,
          });
          modalRef.componentInstance.moveId = moveId;
          modalRef.componentInstance.initialData = response.data;

          modalRef.result
            .then((saved: boolean) => {
              if (saved) {
                this.loadJournalEntries();
              }
            })
            .catch(() => {});
        },
        error: (error: Error) => {
          this.toastService.error(error.message || 'Failed to load journal entry');
        },
      });
  }

  openDeleteConfirm(entry: ClientJournalEntryItem): void {
    const moveId = this.commonHelper.getRecordId(entry.id);
    if (!moveId || !this.canShowJournalListActions(entry)) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Delete Journal Entry';
    modalRef.componentInstance.message = `Are you sure you want to delete "${entry.entry_number || 'this journal entry'}"? This action cannot be undone.`;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.cancelLabel = 'Cancel';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.componentInstance.iconName = 'trash-2';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) {
          this.deleteJournalEntry(moveId);
        }
      })
      .catch(() => {});
  }

  private deleteJournalEntry(moveId: number): void {
    this.journalEntriesService
      .deleteJournalEntry(moveId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (!isApiSuccess(response)) {
            this.toastService.error(
              extractApiErrorMessage(response, 'Failed to delete journal entry'),
            );
            return;
          }
          this.toastService.success(response.message || 'Journal entry deleted successfully');
          this.loadJournalEntries();
        },
        error: (error: Error) => {
          this.toastService.error(error.message || 'Failed to delete journal entry');
        },
      });
  }

  onStatusFilterChange(statusIds: (number | string)[]): void {
    this.selectedStatusIds.set(statusIds.map((id) => Number(id)));
    this.resetAndLoad();
  }

  onDateFilterChange(range: DateRangeUtcResult): void {
    this.dateFilterFrom.set(range.from_date);
    this.dateFilterTo.set(range.to_date);
    this.resetAndLoad();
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
    if (this.isLoading() || page === this.currentPage() || page < 1) return;
    this.currentPage.set(page);
    this.loadJournalEntries();
  }

  onPageSizeChange(size: number): void {
    if (this.isLoading() || size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount);
  }

  getStatusTone(status: string | null | undefined): string {
    return this.commonHelper.getStatusTone(status);
  }

  isVendorEntry(entry: ClientJournalEntryItem): boolean {
    const typeStr = (entry.type || entry.move_type || '').toLowerCase();
    if (typeStr.includes('bill') || typeStr.includes('in_invoice') || typeStr.includes('vendor')) {
      return true;
    }
    const entryNum = (entry.entry_number || '').trim().toUpperCase();
    return entryNum.startsWith('BILL') || entryNum.startsWith('VND');
  }

  onRowClick(entry: ClientJournalEntryItem): void {
    this.openEntryDetails(entry);
  }

  onRowKeydown(event: KeyboardEvent, entry: ClientJournalEntryItem): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.openEntryDetails(entry);
    }
  }

  openEntryDetails(entry: ClientJournalEntryItem): void {
    const recordId = this.commonHelper.getRecordId(entry.id);
    if (!recordId) return;

    if (this.isJournalEntry(entry)) {
      void this.router.navigate(['/client-accounting/journal-entries/details', recordId]);
      return;
    }

    const origin: EntityLinkOrigin = {
      label: 'Journal Entries',
      commands: ['/client-accounting/journal-entries'],
      iconSrc: 'assets/account/accounting.png',
    };

    const isVendor = this.isVendorEntry(entry);
    const commands = isVendor
      ? ['/client-vendor', 'bills', 'details', recordId]
      : ['/client-customers', 'invoices', 'details', recordId];

    void this.router.navigate(commands, {
      state: {
        [ENTITY_LINK_ORIGIN_KEY]: origin,
        openJournalTab: true,
      },
    });
  }

  emptyListMessage(): string {
    if (
      this.searchQuery().trim() ||
      this.selectedStatusIds().length > 0 ||
      this.dateFilterFrom() ||
      this.dateFilterTo()
    ) {
      return 'No journal entries match your search.';
    }
    return 'No journal entries recorded yet.';
  }

  private loadStatusDropdown(): void {
    this.isStatusLoading.set(true);
    this.journalEntriesService
      .getAccountMoveStatusDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isStatusLoading.set(false);
          const statusList = Array.isArray(response?.data) ? response.data : [];
          const options: CommonDropdownOption[] = statusList.map((statusOption) => ({
            id: statusOption.id,
            name: statusOption.name,
            value: statusOption.id,
          }));
          this.statusOptions.set(options);
        },
        error: (err) => {
          this.isStatusLoading.set(false);
          this.statusOptions.set([]);
          this.toastService.error(extractApiErrorMessage(err, 'Failed to load status'));
        },
      });
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadJournalEntries();
  }

  private loadJournalEntries(): void {
    const payload: GetClientAccountJournalEntryListRequest = {
      page: this.currentPage(),
      limit:
        this.pageSize() === this.allPageSize
          ? this.totalRecords() > 0
            ? this.totalRecords()
            : 1000
          : this.pageSize(),
    };

    const searchWord = this.searchQuery().trim();
    const column = this.selectedSearchField()?.trim();
    if (searchWord && column) {
      payload.search_word = searchWord;
      payload.column = column;
    }

    const statusIds = this.selectedStatusIds();
    if (statusIds.length > 0) {
      payload.status_ids = statusIds;
    }

    if (this.dateFilterFrom()) {
      payload.from_date = this.dateFilterFrom()!;
    }
    if (this.dateFilterTo()) {
      payload.to_date = this.dateFilterTo()!;
    }

    this.isLoading.set(true);
    this.journalEntriesService
      .getClientAccountJournalEntryList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          const responseData: unknown = response?.data;
          let entries: ClientJournalEntryItem[] = [];
          let nestedTotalRecords: number | undefined;

          if (Array.isArray(responseData)) {
            entries = responseData as ClientJournalEntryItem[];
          } else if (responseData && typeof responseData === 'object') {
            const nested = responseData as {
              data?: ClientJournalEntryItem[];
              total_records?: number;
            };
            if (Array.isArray(nested.data)) {
              entries = nested.data;
            }
            nestedTotalRecords = nested.total_records;
          }

          if (response?.status === false && entries.length === 0) {
            this.resetList();
            this.toastService.error(
              response.message?.trim() || 'Failed to load journal entries',
            );
            return;
          }

          this.journalEntries.set(entries);
          const total = response.total_records ?? nestedTotalRecords ?? entries.length;
          this.totalRecords.set(this.commonHelper.getTotalRecords(total, entries.length));
        },
        error: (err) => {
          this.isLoading.set(false);
          this.resetList();
          this.toastService.error(extractApiErrorMessage(err, 'Failed to load journal entries'));
        },
      });
  }

  private resetList(): void {
    this.journalEntries.set([]);
    this.totalRecords.set(0);
  }
}
