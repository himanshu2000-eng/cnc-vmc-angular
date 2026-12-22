import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../../../shared/components/pagination/app-pagination.component';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { EntityLinkOrigin, readEntityLinkOrigin } from '../../../../shared/utils/entity-route.util';
import { AddEditPaymentTypeComponent } from '../add-edit-payment-type/add-edit-payment-type.component';
import {
  FuelStationPaymentTypeListItem,
  GetPaymentEntriesRequest,
  PaymentEntry,
} from '../payment-type.model';
import { PaymentTypeService } from '../payment-type.service';

@Component({
  selector: 'app-payment-type-detail',
  standalone: false,
  templateUrl: './payment-type-detail.component.html',
  styleUrl: './payment-type-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentTypeDetailComponent implements OnInit {
  private readonly paymentTypeService = inject(PaymentTypeService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly canManagePaymentTypes = this.authService.canManagePaymentTypes;
  readonly paymentType = signal<FuelStationPaymentTypeListItem | null>(null);
  readonly paymentTypeIds = signal<number[]>([]);
  readonly paymentEntries = signal<PaymentEntry[]>([]);
  readonly isPaymentEntriesLoading = signal(false);
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly currentBalance = signal<number | null>(null);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;

  origin: EntityLinkOrigin | null = null;

  ngOnInit(): void {
    this.origin = readEntityLinkOrigin(this.router);

    const nav = this.router.getCurrentNavigation();
    const statePaymentTypeIds = (nav?.extras.state?.['paymentTypeIds'] ?? history.state?.paymentTypeIds) as number[] | undefined;
    if (Array.isArray(statePaymentTypeIds) && statePaymentTypeIds.length > 0) {
      this.paymentTypeIds.set(statePaymentTypeIds);
    }

    const navigationPaymentType = nav?.extras.state?.['paymentType'];
    const savedPaymentType = history.state?.paymentType;
    if (this.isPaymentType(navigationPaymentType)) {
      this.paymentType.set(navigationPaymentType);
    } else if (this.isPaymentType(savedPaymentType)) {
      this.paymentType.set(savedPaymentType);
    }

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const paymentTypeId = Number(params.get('id'));
      if (!Number.isFinite(paymentTypeId) || paymentTypeId <= 0) {
        this.toastService.error('Payment method ID not found');
        this.goBack();
        return;
      }

      const current = this.paymentType();
      if (!current || Number(current.id) !== paymentTypeId) {
        this.fetchPaymentType(paymentTypeId);
      } else if (this.paymentTypeIds().length === 0) {
        this.fetchPaymentType(paymentTypeId);
      }

      this.currentPage.set(1);
      this.loadPaymentEntries(paymentTypeId);
    });
  }

  fetchPaymentType(paymentTypeId: number): void {
    this.paymentTypeService
      .getPaymentTypeForm(paymentTypeId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (res.data) {
            this.paymentType.set(res.data);
          }
        },
      });

    if (this.paymentTypeIds().length === 0) {
      this.paymentTypeService
        .getPaymentTypesList({ page: 1, limit: 100 })
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            if (Array.isArray(res.data)) {
              const ids = res.data
                .map((item) => Number(item.id))
                .filter((id) => Number.isFinite(id) && id > 0);
              if (ids.length > 0) {
                this.paymentTypeIds.set(ids);
              }
            }
            if (!this.paymentType()) {
              const found = res.data?.find((item) => Number(item.id) === paymentTypeId);
              if (found) {
                this.paymentType.set(found);
              }
            }
          },
        });
    }
  }

  canNavigatePrevious(): boolean {
    const ids = this.paymentTypeIds();
    const currentId = this.getPaymentTypeId();
    if (!currentId || ids.length === 0) return false;
    return ids.indexOf(currentId) > 0;
  }

  canNavigateNext(): boolean {
    const ids = this.paymentTypeIds();
    const currentId = this.getPaymentTypeId();
    if (!currentId || ids.length === 0) return false;
    const index = ids.indexOf(currentId);
    return index >= 0 && index < ids.length - 1;
  }

  onPreviousPaymentType(): void {
    const ids = this.paymentTypeIds();
    const currentId = this.getPaymentTypeId();
    const index = ids.indexOf(currentId);
    if (index > 0) {
      const prevId = ids[index - 1];
      void this.router.navigate(['/configuration/payment-methods/details', prevId], {
        state: { paymentTypeIds: ids, origin: this.origin },
      });
    }
  }

  onNextPaymentType(): void {
    const ids = this.paymentTypeIds();
    const currentId = this.getPaymentTypeId();
    const index = ids.indexOf(currentId);
    if (index >= 0 && index < ids.length - 1) {
      const nextId = ids[index + 1];
      void this.router.navigate(['/configuration/payment-methods/details', nextId], {
        state: { paymentTypeIds: ids, origin: this.origin },
      });
    }
  }

  openEditModal(): void {
    const item = this.paymentType();
    if (!this.canManagePaymentTypes() || !item) return;

    const modalRef = this.modalService.open(AddEditPaymentTypeComponent, {
      backdrop: 'static',
      keyboard: false,
      centered: true,
      size: 'md',
    });

    modalRef.componentInstance.paymentType = item;

    modalRef.result
      .then((saved: boolean) => {
        if (!saved) return;
        this.fetchPaymentType(this.getPaymentTypeId());
        this.loadPaymentEntries(this.getPaymentTypeId());
      })
      .catch(() => {});
  }

  goBack(): void {
    if (this.origin?.commands) {
      void this.router.navigate(this.origin.commands);
      return;
    }
    void this.router.navigate(['/configuration/payment-methods']);
  }

  backToOriginRecord(): void {
    if (this.origin?.recordCommands) {
      void this.router.navigate(this.origin.recordCommands, { state: this.origin.recordState });
      return;
    }
    this.goBack();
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

  onPageChange(page: number): void {
    if (this.isPaymentEntriesLoading() || page === this.currentPage() || page < 1) return;
    this.currentPage.set(page);
    this.loadPaymentEntries(this.getPaymentTypeId());
  }

  onPageSizeChange(size: number): void {
    if (this.isPaymentEntriesLoading() || size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount);
  }

  formatEntryAmount(amount: number | null | undefined): string {
    const num = Number(amount);
    if (!Number.isFinite(num) || num === 0) return '-';
    return this.commonHelper.formatAmount(num);
  }

  formatAccount(code?: string | null, name?: string | null): string {
    if (!code && !name) return '-';
    if (code && name) return `${code} - ${name}`;
    return code || name || '-';
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadPaymentEntries(this.getPaymentTypeId());
  }

  private loadPaymentEntries(paymentTypeId: number): void {
    const payload: GetPaymentEntriesRequest = {
      payment_type_id: paymentTypeId,
      page: this.currentPage(),
      limit: this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize(),
    };
    const searchWord = this.searchQuery().trim();
    if (searchWord) payload.search_word = searchWord;

    this.isPaymentEntriesLoading.set(true);
    this.paymentTypeService
      .getPaymentEntries(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isPaymentEntriesLoading.set(false);
          if (response.status === false) {
            this.clearEntries();
            this.toastService.error(response.message?.trim() || 'Failed to load payment entries');
            return;
          }

          const entries = Array.isArray(response.data) ? response.data : [];
          this.paymentEntries.set(entries);
          this.currentBalance.set(response.current_balance ?? null);
          this.totalRecords.set(
            this.commonHelper.getTotalRecords(response.total_records, entries.length),
          );
        },
        error: (error: Error) => {
          this.isPaymentEntriesLoading.set(false);
          this.clearEntries();
          this.toastService.error(error.message?.trim() || 'Failed to load payment entries');
        },
      });
  }

  private clearEntries(): void {
    this.paymentEntries.set([]);
    this.currentBalance.set(null);
    this.totalRecords.set(0);
  }

  private getPaymentTypeId(): number {
    return Number(this.route.snapshot.paramMap.get('id')) || 0;
  }

  private isPaymentType(value: unknown): value is FuelStationPaymentTypeListItem {
    if (!value || typeof value !== 'object') return false;
    const item = value as Partial<FuelStationPaymentTypeListItem>;
    return Number.isFinite(Number(item.id)) && Number(item.id) > 0;
  }
}
