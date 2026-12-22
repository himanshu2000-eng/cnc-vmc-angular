import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { SearchFieldOption } from '../../core/models/common.model';
import { ToastService } from '../../core/services/toast.service';
import {
  CommonDropdownOption,
  CommonDropdownValue,
} from '../../shared/components/common-dropdown/common-dropdown.component';
import { ConfirmModalComponent } from '../../shared/components/confirm-modal/confirm-modal.component';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../shared/components/pagination/app-pagination.component';
import { DateRangeUtcResult } from '../../shared/utils/date.util';
import { CommonHelperService } from '../../shared/services/common-helper.service';
import { AddSubscriptionComponent } from './add-subscription/add-subscription.component';
import {
  SubscriptionListItem,
  SubscriptionListRequest,
} from './subscription.model';
import { SubscriptionService } from './subscription.service';

@Component({
  selector: 'app-subscription',
  templateUrl: './subscription.component.html',
  styleUrls: ['./subscription.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubscriptionComponent implements OnInit {
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly commonHelper = inject(CommonHelperService);

  readonly subscriptions = signal<SubscriptionListItem[]>([]);
  readonly isLoading = signal(false);
  readonly isStatusLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly selectedStatusIds = signal<number[]>([]);
  readonly statusOptions = signal<CommonDropdownOption[]>([]);
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly dateFilterFrom = signal<string | null>(null);
  readonly dateFilterTo = signal<string | null>(null);

  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Customer', value: 'customer' },
    { label: 'Industry', value: 'industry' },
    { label: 'Name', value: 'name' },
  ];

  readonly hasActiveFilters = computed(
    () => this.selectedStatusIds().length > 0 || !!this.dateFilterFrom() || !!this.dateFilterTo(),
  );

  readonly isFilterVisible = signal(true);

  ngOnInit(): void {
    this.loadSubscriptionStatusDropdown();
    this.loadSubscriptions();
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

  onSearchFieldChange(field: string): void {
    this.selectedSearchField.set(field);
    this.resetAndLoad();
  }

  onStatusFilterChange(values: CommonDropdownValue[]): void {
    const statusIds: number[] = [];
    if (Array.isArray(values)) {
      for (const statusValue of values) {
        const statusId = Number(statusValue);
        if (!Number.isNaN(statusId)) {
          statusIds.push(statusId);
        }
      }
    }
    this.selectedStatusIds.set(statusIds);
    this.resetAndLoad();
  }

  emptyListMessage(): string {
    if (this.searchQuery().trim() || this.hasActiveFilters()) {
      return 'No Subscriptions Match Your Search/Filters.';
    }
    return 'No Subscriptions Listed Yet.';
  }

  formatAmount(amount: number | null): string {
    return this.commonHelper.formatAmount(amount);
  }

  openCreateSubscriptionModal(): void {
    this.openSubscriptionModal();
  }

  openUpdateSubscriptionModal(subscription: SubscriptionListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.openSubscriptionModal(subscription);
  }

  deleteSubscription(subscription: SubscriptionListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    const recordId = this.commonHelper.getRecordId(subscription.id);
    if (recordId === null) {
      this.toastService.error('Subscription ID Not Found');
      return;
    }

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Subscription?';
    modalRef.componentInstance.message = 'Are you sure you want to delete this subscription?';
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result.then((confirmed) => confirmed && this.confirmDeleteSubscription(recordId)).catch(() => { });
  }

  openSubscriptionDetails(subscription: SubscriptionListItem): void {
    const subscriptionId = this.commonHelper.getRecordId(subscription.id);
    if (subscriptionId === null) {
      this.toastService.error('Subscription ID Not Found');
      return;
    }

    const recordIds = this.subscriptions()
      .map((item) => this.commonHelper.getRecordId(item.id))
      .filter((id): id is number => id !== null);

    void this.router.navigate(['details', subscriptionId], {
      relativeTo: this.route,
      state: { subscription, recordIds },
    });
  }

  onSubscriptionRowKeydown(event: KeyboardEvent, subscription: SubscriptionListItem): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;

    event.preventDefault();
    this.openSubscriptionDetails(subscription);
  }

  onPageChange(page: number): void {
    if (this.isLoading() || page === this.currentPage() || page < 1) return;

    this.currentPage.set(page);
    this.loadSubscriptions();
  }

  onPageSizeChange(size: number): void {
    if (this.isLoading() || size === this.pageSize()) return;

    this.pageSize.set(size);
    this.resetAndLoad();
  }

  onDateFilterChange(range: DateRangeUtcResult): void {
    this.dateFilterFrom.set(range.from_date);
    this.dateFilterTo.set(range.to_date);
    this.resetAndLoad();
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadSubscriptions();
  }

  private createListRequest(): SubscriptionListRequest {
    const searchWord = this.searchQuery().trim();
    const payload: SubscriptionListRequest = {
      page: this.currentPage(),
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (searchWord) {
      payload.column = this.selectedSearchField();
      payload.search_word = searchWord;
    }
    if (this.selectedStatusIds().length > 0) {
      payload.status_ids = this.selectedStatusIds();
    }
    if (this.dateFilterFrom()) {
      payload.from_date = this.dateFilterFrom()!;
    }
    if (this.dateFilterTo()) {
      payload.to_date = this.dateFilterTo()!;
    }

    return payload;
  }

  private loadSubscriptionStatusDropdown(): void {
    this.isStatusLoading.set(true);
    this.subscriptionService
      .getSubscriptionStatusDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isStatusLoading.set(false);
          if (res?.status) {
            const options: CommonDropdownOption[] = [];
            for (const statusOption of res.data ?? []) {
              options.push({
                id: statusOption.id,
                name: statusOption.name,
                value: statusOption.id,
              });
            }
            this.statusOptions.set(options);
          } else {
            this.statusOptions.set([]);
          }
        },
        error: (err) => {
          this.isStatusLoading.set(false);
          this.statusOptions.set([]);
          this.toastService.error(err?.error?.message || 'Failed to load subscription status dropdown');
        },
      });
  }

  private loadSubscriptions(): void {
    this.isLoading.set(true);
    const payload = this.createListRequest();

    this.subscriptionService
      .getSubscriptionList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          if (res?.status) {
            this.subscriptions.set(res.data ?? []);
            this.totalRecords.set(res.total_records ?? 0);
          } else {
            this.subscriptions.set([]);
            this.totalRecords.set(0);
          }
        },
        error: (err) => {
          this.isLoading.set(false);
          this.subscriptions.set([]);
          this.totalRecords.set(0);
          this.toastService.error(err?.error?.message || 'Failed to load subscriptions');
        },
      });
  }

  private openSubscriptionModal(subscription: SubscriptionListItem | null = null): void {
    const modalRef = this.modalService.open(AddSubscriptionComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.subscription = subscription;

    modalRef.result
      .then((saved) => saved && this.loadSubscriptions())
      .catch(() => { });
  }

  private confirmDeleteSubscription(recordId: number): void {
    this.subscriptionService
      .deleteSubscription(recordId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (res?.status) {
            this.toastService.success(res?.message || 'Subscription deleted successfully');
            this.loadSubscriptions();
          } else {
            this.toastService.error(res?.message || 'Failed to delete subscription');
          }
        },
        error: (err) => {
          this.toastService.error(err?.error?.message || 'Failed to delete subscription');
        },
      });
  }
}
