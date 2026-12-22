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
import { ToastService } from '../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS } from '../../../../shared/components/pagination/app-pagination.component';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { AddEditInternalTransferModalComponent } from './add-edit-internal-transfer-modal/add-edit-internal-transfer-modal.component';
import { InternalTransferItem } from './internal-transfers.model';
import { InternalTransfersService } from './internal-transfers.service';

@Component({
  selector: 'app-client-internal-transfers',
  standalone: false,
  templateUrl: './internal-transfers.component.html',
  styleUrl: './internal-transfers.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientInternalTransfersComponent implements OnInit {
  private readonly internalTransfersService = inject(InternalTransfersService);
  private readonly modalService = inject(NgbModal);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly transfersList = signal<InternalTransferItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;

  ngOnInit(): void {
    this.loadTransfers();
  }

  loadTransfers(): void {
    this.isLoading.set(true);

    const payload = {
      page: this.currentPage(),
      limit: this.pageSize(),
      ...(this.searchQuery().trim() ? { search_word: this.searchQuery().trim() } : {}),
    };

    this.internalTransfersService
      .getInternalTransfers(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response.status === false) {
            this.transfersList.set([]);
            this.totalRecords.set(0);
            this.toastService.error(response.message || 'Failed to load internal transfers');
            return;
          }

          const records = response.data?.records || [];
          this.transfersList.set(records);
          this.totalRecords.set(response.data?.total_records || records.length);
        },
        error: (error: Error) => {
          this.isLoading.set(false);
          this.transfersList.set([]);
          this.totalRecords.set(0);
          this.toastService.error(error.message || 'Failed to load internal transfers');
        },
      });
  }

  openTransferDetails(transfer: InternalTransferItem): void {
    void this.router.navigate(['/client-accounting/internal-transfers/details', transfer.id]);
  }

  openCreateModal(): void {
    this.openTransferModal();
  }

  openEditModal(transfer: InternalTransferItem): void {
    this.openTransferModal(transfer);
  }

  openDeleteConfirm(transfer: InternalTransferItem): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Delete Internal Transfer';
    modalRef.componentInstance.message = `Are you sure you want to delete "${transfer.name}"? This action cannot be undone.`;
    modalRef.componentInstance.confirmBtnText = 'Delete';
    modalRef.componentInstance.confirmBtnClass = 'btn-danger';

    modalRef.result
      .then((confirmed: boolean) => {
        if (confirmed) {
          this.deleteTransfer(transfer.id);
        }
      })
      .catch(() => { });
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
    if (this.isLoading() || page === this.currentPage() || page < 1) return;
    this.currentPage.set(page);
    this.loadTransfers();
  }

  onPageSizeChange(size: number): void {
    if (this.isLoading() || size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount);
  }

  getStateLabel(state: string | null | undefined): string {
    return this.commonHelper.getStateLabel(state);
  }

  getStatusTone(state: string | null | undefined): string {
    return this.commonHelper.getStatusTone(state);
  }

  private openTransferModal(transfer: InternalTransferItem | null = null): void {
    const modalRef = this.modalService.open(AddEditInternalTransferModalComponent, {
      backdrop: 'static',
      centered: true,
      size: 'md',
    });
    if (transfer) {
      modalRef.componentInstance.transfer = transfer;
    }
    modalRef.result
      .then((saved: boolean) => {
        if (saved) {
          this.loadTransfers();
        }
      })
      .catch(() => { });
  }

  private deleteTransfer(recId: number): void {
    this.internalTransfersService
      .deleteInternalTransfer(recId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (response.status === false) {
            this.toastService.error(response.message || 'Failed to delete internal transfer');
            return;
          }
          this.toastService.success(response.message || 'Internal transfer deleted successfully');
          this.loadTransfers();
        },
        error: (error: Error) => {
          this.toastService.error(error.message || 'Failed to delete internal transfer');
        },
      });
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadTransfers();
  }
}
