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
import { take } from 'rxjs/operators';
import { SearchFieldOption } from '../../core/models/common.model';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { TopbarService } from '../../layout/components/topbar/topbar.service';
import { extractApiErrorMessage, isApiSuccess } from '../../core/utils/api-error.util';
import { ConfirmModalComponent } from '../../shared/components/confirm-modal/confirm-modal.component';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../shared/components/pagination/app-pagination.component';
import { CommonHelperService } from '../../shared/services/common-helper.service';
import { AddEditClientVendorComponent } from './add-edit-client-vendor/add-edit-client-vendor.component';
import {
  ClientVendorListItem,
  ClientVendorListRequest,
} from './client-vendor.model';
import { ClientVendorService } from './client-vendor.service';

@Component({
  selector: 'app-client-vendor',
  standalone: false,
  templateUrl: './client-vendor.component.html',
  styleUrl: './client-vendor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientVendorComponent implements OnInit {
  private readonly clientVendorService = inject(ClientVendorService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly topbarService = inject(TopbarService);
  private readonly authService = inject(AuthService);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly router = inject(Router);

  readonly canManageVendors = this.authService.canManageVendors;

  readonly clientVendors = signal<ClientVendorListItem[]>([]);
  readonly isClientVendorsLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Name', value: 'name' },
    { label: 'Email', value: 'email' },
    { label: 'Mobile', value: 'mobile_number' },
  ];
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;

  private isClientVendorsRequestInFlight = false;

  ngOnInit(): void {
    this.loadClientVendors();
    this.topbarService.industryChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() =>
      this.resetAndLoad()
    );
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
    if (this.isClientVendorsLoading() || page === this.currentPage() || page < 1) return;

    this.currentPage.set(page);
    this.loadClientVendors();
  }

  onPageSizeChange(size: number): void {
    if (this.isClientVendorsLoading() || size === this.pageSize()) return;

    this.pageSize.set(size);
    this.resetAndLoad();
  }

  openCreateVendorModal(event?: Event): void {
    if (!this.canManageVendors()) return;
    event?.preventDefault();
    event?.stopPropagation();
    this.openVendorModal();
  }

  openUpdateVendorModal(vendor: ClientVendorListItem, event?: Event): void {
    if (!this.canManageVendors()) return;
    event?.preventDefault();
    event?.stopPropagation();
    this.openVendorModal(vendor);
  }

  openVendorDetails(vendor: ClientVendorListItem): void {
    const vendorId = this.commonHelper.getRecordId(vendor.id);
    if (!vendorId) {
      this.toastService.error('Vendor ID not found');
      return;
    }

    const vendorIds = this.clientVendors()
      .map((item) => this.commonHelper.getRecordId(item.id))
      .filter((id): id is number => id !== null);
    void this.router.navigate(['/client-vendor', 'vendors', 'details', vendorId], {
      state: { vendorIds },
    });
  }

  onVendorRowKeydown(event: KeyboardEvent, vendor: ClientVendorListItem): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;

    event.preventDefault();
    this.openVendorDetails(vendor);
  }

  private openVendorModal(vendor: ClientVendorListItem | null = null): void {
    if (!this.canManageVendors()) return;
    const modalRef = this.modalService.open(AddEditClientVendorComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.vendor = vendor;
    modalRef.result.then((saved) => {
      if (saved) {
        this.loadClientVendors();
      }
    }).catch(() => { });
  }

  deleteClientVendor(vendor: ClientVendorListItem, event: Event): void {
    if (!this.canManageVendors()) return;
    event.preventDefault();
    event.stopPropagation();

    const vendorId = this.commonHelper.getRecordId(vendor.id);
    if (vendorId === null) {
      this.toastService.error('Vendor ID not found');
      return;
    }

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Vendor?';
    modalRef.componentInstance.message = 'Are you sure you want to delete ';
    modalRef.componentInstance.entityName = vendor.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.result.then((confirmed) => {
      if (confirmed) this.confirmDeleteClientVendor(vendorId);
    }).catch(() => { });
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadClientVendors();
  }

  private createListRequest(): ClientVendorListRequest {
    const request: ClientVendorListRequest = {
      page: this.currentPage(),
      is_fuel_vendor: true,
      is_fuel_customer: false,
    };
    const searchWord = this.searchQuery().trim();

    request.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (searchWord) {
      request.column = this.selectedSearchField();
      request.search_word = searchWord;
    }

    return request;
  }

  private loadClientVendors(): void {
    if (this.isClientVendorsRequestInFlight) return;
    this.isClientVendorsRequestInFlight = true;
    this.isClientVendorsLoading.set(true);

    const request = this.createListRequest();
    this.clientVendorService.getClientVendorList(request).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isClientVendorsRequestInFlight = false;
        this.isClientVendorsLoading.set(false);

        if (response.status === false && !Array.isArray(response.data)) {
          this.resetClientVendorsList();
          this.toastService.error(response.message?.trim() || 'Failed to load vendors');
          return;
        }

        const vendorList = Array.isArray(response.data) ? response.data : [];
        this.clientVendors.set(vendorList);
        this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, vendorList.length));
      },
      error: (error: unknown) => {
        this.isClientVendorsRequestInFlight = false;
        this.isClientVendorsLoading.set(false);
        this.resetClientVendorsList();
        this.toastService.error(extractApiErrorMessage(error, 'Failed to load vendors'));
      },
    });
  }

  private resetClientVendorsList(): void {
    this.clientVendors.set([]);
    this.totalRecords.set(0);
  }

  private confirmDeleteClientVendor(vendorId: number): void {
    this.clientVendorService.deleteClientVendor(vendorId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (!isApiSuccess(response)) {
          this.toastService.error(response.message?.trim() || 'Failed to delete vendor');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Vendor deleted successfully');
        this.loadClientVendors();
      },
      error: (error: unknown) => {
        this.toastService.error(extractApiErrorMessage(error, 'Failed to delete vendor'));
      },
    });
  }
}
