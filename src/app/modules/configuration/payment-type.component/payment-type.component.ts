import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../shared/components/search-bar/app-search-bar.component';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { AddEditPaymentTypeComponent } from './add-edit-payment-type/add-edit-payment-type.component';
import {
  FuelStationPaymentTypeListItem,
  GetFuelStationPaymentTypeListRequest,
} from './payment-type.model';
import { PaymentTypeService } from './payment-type.service';

@Component({
  selector: 'app-payment-type',
  standalone: false,
  templateUrl: './payment-type.component.html',
  styleUrl: './payment-type.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentTypeComponent implements OnInit {
  private readonly paymentTypeService = inject(PaymentTypeService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly modalService = inject(NgbModal);
  private readonly topbarService = inject(TopbarService);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly canManagePaymentTypes = this.authService.canManagePaymentTypes;
  readonly paymentTypesList = signal<FuelStationPaymentTypeListItem[]>([]);
  readonly isPaymentTypeListLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  ngOnInit(): void {
    this.getPaymentTypesList();
    this.topbarService.industryChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.resetAndLoad();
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

  onSearchFieldChange(field: string): void {
    this.selectedSearchField.set(field);
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (this.isPaymentTypeListLoading() || page === this.currentPage() || page < 1) return;
    this.currentPage.set(page);
    this.getPaymentTypesList();
  }

  onPageSizeChange(size: number): void {
    if (this.isPaymentTypeListLoading() || size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  openCreateModal(): void {
    if (!this.canManagePaymentTypes()) return;
    this.openPaymentTypeModal(null);
  }

  openEditModal(paymentType: FuelStationPaymentTypeListItem): void {
    if (!this.canManagePaymentTypes()) return;
    this.openPaymentTypeModal(paymentType);
  }

  openPaymentTypeDetails(paymentType: FuelStationPaymentTypeListItem): void {
    const paymentTypeId = Number(paymentType.id);
    if (!Number.isFinite(paymentTypeId) || paymentTypeId <= 0) {
      this.toastService.error('Payment method ID not found');
      return;
    }

    const paymentTypeIds = this.paymentTypesList()
      .map((item) => Number(item.id))
      .filter((id) => Number.isFinite(id) && id > 0);

    void this.router.navigate(['details', paymentTypeId], {
      relativeTo: this.route,
      state: { paymentType, paymentTypeIds },
    });
  }

  openDeleteConfirm(paymentType: FuelStationPaymentTypeListItem): void {
    if (!this.canManagePaymentTypes()) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Payment Method?';
    modalRef.componentInstance.message = `Are you sure you want to delete this payment method?`;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result.then((confirmed) => confirmed && this.deletePaymentType(paymentType)).catch(() => { });
  }

  private openPaymentTypeModal(paymentType: FuelStationPaymentTypeListItem | null = null): void {
    const modalRef = this.modalService.open(AddEditPaymentTypeComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.paymentType = paymentType;
    modalRef.result.then((saved) => saved && this.getPaymentTypesList()).catch(() => { });
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.getPaymentTypesList();
  }

  private getPaymentTypesList(): void {
    this.isPaymentTypeListLoading.set(true);
    this.paymentTypeService.getPaymentTypesList(this.createListRequest()).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isPaymentTypeListLoading.set(false);

        if (response.status === false) {
          this.resetPaymentTypeList();
          this.toastService.error(response.message?.trim() || 'Failed to load payment methods');
          return;
        }

        const paymentTypes = Array.isArray(response.data) ? response.data : [];
        this.paymentTypesList.set(paymentTypes);
        this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, paymentTypes.length));
      },
      error: (error: Error) => {
        this.isPaymentTypeListLoading.set(false);
        this.resetPaymentTypeList();
        this.toastService.error(error.message?.trim() || 'Failed to load payment methods');
      },
    });
  }

  private createListRequest(): GetFuelStationPaymentTypeListRequest {
    const request: GetFuelStationPaymentTypeListRequest = {
      page: this.currentPage(),
    };
    const searchWord = this.searchQuery().trim();
    const column = this.selectedSearchField().trim();

    request.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (column && searchWord) {
      request.column = column;
      request.search_word = searchWord;
    }

    return request;
  }

  private resetPaymentTypeList(): void {
    this.paymentTypesList.set([]);
    this.totalRecords.set(0);
  }

  private deletePaymentType(paymentType: FuelStationPaymentTypeListItem): void {
    const paymentTypeId = Number(paymentType.id);
    if (!Number.isFinite(paymentTypeId) || paymentTypeId <= 0) {
      this.toastService.error('Payment method ID not found');
      return;
    }

    this.paymentTypeService.deleteFuelStationPaymentType(paymentTypeId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to delete payment method');
          return;
        }
        this.toastService.success(response.message?.trim() || 'Payment method deleted successfully');
        this.getPaymentTypesList();
      },
      error: (error: Error) => {
        this.toastService.error(error.message?.trim() || 'Failed to delete payment method');
      },
    });
  }
}
