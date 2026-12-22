import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { SearchFieldOption } from '../../core/models/common.model';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmModalComponent } from '../../shared/components/confirm-modal/confirm-modal.component';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../shared/components/pagination/app-pagination.component';
import { CommonHelperService } from '../../shared/services/common-helper.service';
import { AddUpdateVendorComponent } from './add-update-vendor/add-update-vendor.component';
import { VendorListItem, VendorListRequest } from './vendor.model';
import { VendorService } from './vendor.service';
import { UsersService } from '../users/pages/users-page/users-page.service';

@Component({
  selector: 'app-vendor',
  standalone: false,
  templateUrl: './vendor.component.html',
  styleUrl: './vendor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VendorComponent implements OnInit {
  private readonly vendorService = inject(VendorService);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  readonly vendors = signal<VendorListItem[]>([]);
  readonly isVendorsLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Name', value: 'name' },
    { label: 'Email', value: 'email' },
    { label: 'Mobile', value: 'mobile' },
  ];

  ngOnInit(): void {
    this.loadVendorList();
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
    if (this.isVendorsLoading() || page === this.currentPage() || page < 1) return;

    this.currentPage.set(page);
    this.loadVendorList();
  }

  onPageSizeChange(size: number): void {
    if (this.isVendorsLoading() || size === this.pageSize()) return;

    this.pageSize.set(size);
    this.resetAndLoad();
  }

  openCreateVendorModal(vendor?: VendorListItem, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();

    const modalRef = this.modalService.open(AddUpdateVendorComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.vendor = vendor ?? null;

    modalRef.result.then((saved) => saved && this.loadVendorList()).catch(() => { });
  }

  openVendorDetails(vendor: VendorListItem): void {
    const vendorId = this.commonHelper.getRecordId(vendor.id);
    if (!vendorId) {
      this.toastService.error('Vendor ID not found');
      return;
    }

    const vendorIds = this.vendors()
      .map((item) => this.commonHelper.getRecordId(item.id))
      .filter((id): id is number => id !== null);
    void this.router.navigate(['/vendors', 'vendors', 'details', vendorId], {
      state: { vendorIds },
    });
  }

  onVendorRowKeydown(event: KeyboardEvent, vendor: VendorListItem): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;

    event.preventDefault();
    this.openVendorDetails(vendor);
  }

  deleteVendor(vendor: VendorListItem, event: Event): void {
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
    modalRef.componentInstance.message = 'Are you sure you want to delete this vendor?';
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.result.then((confirmed) => confirmed && this.confirmDeleteVendor(vendorId)).catch(() => { });
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadVendorList();
  }

  private createListRequest(): VendorListRequest {
    const request: VendorListRequest = {
      page: this.currentPage(),
    };

    request.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();

    const searchWord = this.searchQuery().trim();
    if (searchWord) {
      request.column = this.selectedSearchField();
      request.search_word = searchWord;
    }

    return request;
  }

  private loadVendorList(): void {
    this.isVendorsLoading.set(true);
    this.vendorService.getVendorList(this.createListRequest()).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isVendorsLoading.set(false);
        if (response.status === false) {
          this.resetVendorList();
          this.toastService.error(response.message?.trim() || 'Failed to load vendors');
          return;
        }

        const vendors = this.getVendorRows(response.data);
        this.vendors.set(vendors);
        this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, vendors.length));
      },
      error: (err) => {
        this.isVendorsLoading.set(false);
        this.resetVendorList();
        this.toastService.error(err?.error?.message || 'Failed to load vendors');
      },
    });
  }

  private getVendorRows(data: unknown): VendorListItem[] {
    const rows: unknown[] = Array.isArray(data) ? data
      : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>)['data'])
        ? (data as Record<string, unknown>)['data'] as unknown[] : [];

    return rows.filter((vendor): vendor is VendorListItem =>
      Boolean(vendor) && Number((vendor as VendorListItem).id) > 0,
    );
  }

  private resetVendorList(): void {
    this.vendors.set([]);
    this.totalRecords.set(0);
  }


  private confirmDeleteVendor(vendorId: number): void {
    this.usersService.deleteUser(vendorId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to delete vendor');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Vendor deleted');
        this.loadVendorList();
      },
      error: (error: Error) => {
        this.toastService.error(error.message?.trim() || 'Failed to delete vendor');
      },
    });
  }
}
