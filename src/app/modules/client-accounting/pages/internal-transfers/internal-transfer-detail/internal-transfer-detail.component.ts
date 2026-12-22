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
import { ToastService } from '../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../shared/components/confirm-modal/confirm-modal.component';
import { CommonHelperService } from '../../../../../shared/services/common-helper.service';
import { AddEditInternalTransferModalComponent } from '../add-edit-internal-transfer-modal/add-edit-internal-transfer-modal.component';
import { InternalTransferFormData } from '../internal-transfers.model';
import { InternalTransfersService } from '../internal-transfers.service';

@Component({
  selector: 'app-internal-transfer-detail',
  standalone: false,
  templateUrl: './internal-transfer-detail.component.html',
  styleUrl: './internal-transfer-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InternalTransferDetailComponent implements OnInit {
  private readonly internalTransfersService = inject(InternalTransfersService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly transfer = signal<InternalTransferFormData | null>(null);
  readonly isLoading = signal(false);
  readonly isConfirming = signal(false);
  readonly isResettingToDraft = signal(false);

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const transferId = Number(params.get('id'));
      if (!Number.isFinite(transferId) || transferId <= 0) {
        this.toastService.error('Transfer ID not found');
        this.goBack();
        return;
      }
      this.loadTransferDetail(transferId);
    });
  }

  loadTransferDetail(id: number): void {
    this.isLoading.set(true);
    this.internalTransfersService
      .getInternalTransferForm(id)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response.status === false || !response.data) {
            this.toastService.error(response.message || 'Failed to load transfer details');
            this.goBack();
            return;
          }
          this.transfer.set(response.data);
        },
        error: (error: Error) => {
          this.isLoading.set(false);
          this.toastService.error(error.message || 'Failed to load transfer details');
          this.goBack();
        },
      });
  }

  isDraft(state: string | null | undefined): boolean {
    if (!state) return true;
    return state.trim().toLowerCase() === 'draft';
  }

  isActionLoading(): boolean {
    return this.isConfirming() || this.isResettingToDraft();
  }

  confirmTransfer(): void {
    const item = this.transfer();
    if (!item || !this.isDraft(item.state) || this.isActionLoading()) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Confirm Internal Transfer';
    modalRef.componentInstance.message = 'Are you sure you want to confirm this internal transfer?';
    modalRef.componentInstance.confirmLabel = 'Confirm';
    modalRef.componentInstance.cancelLabel = 'Cancel';
    modalRef.componentInstance.variant = 'primary';
    modalRef.componentInstance.iconName = 'check';

    modalRef.result
      .then((confirmed: boolean) => {
        if (confirmed) {
          this.executeConfirmTransfer(item.id);
        }
      })
      .catch(() => {});
  }

  resetToDraft(): void {
    const item = this.transfer();
    if (!item || this.isDraft(item.state) || this.isActionLoading()) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Reset to Draft';
    modalRef.componentInstance.message = 'Are you sure you want to reset this internal transfer to draft?';
    modalRef.componentInstance.confirmLabel = 'Reset to Draft';
    modalRef.componentInstance.cancelLabel = 'Cancel';
    modalRef.componentInstance.variant = 'warning';
    modalRef.componentInstance.iconName = 'alert-triangle';

    modalRef.result
      .then((confirmed: boolean) => {
        if (confirmed) {
          this.executeResetToDraft(item.id);
        }
      })
      .catch(() => {});
  }

  private executeConfirmTransfer(id: number): void {
    this.isConfirming.set(true);
    this.internalTransfersService
      .confirmInternalTransfer(id)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isConfirming.set(false);
          if (response.status === false) {
            this.toastService.error(response.message || 'Failed to confirm internal transfer');
            return;
          }
          this.toastService.success(response.message || 'Internal transfer confirmed successfully');
          this.loadTransferDetail(id);
        },
        error: (error: Error) => {
          this.isConfirming.set(false);
          this.toastService.error(error.message || 'Failed to confirm internal transfer');
        },
      });
  }

  private executeResetToDraft(id: number): void {
    this.isResettingToDraft.set(true);
    this.internalTransfersService
      .resetInternalTransferToDraft(id)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isResettingToDraft.set(false);
          if (response.status === false) {
            this.toastService.error(response.message || 'Failed to reset internal transfer to draft');
            return;
          }
          this.toastService.success(response.message || 'Internal transfer reset to draft successfully');
          this.loadTransferDetail(id);
        },
        error: (error: Error) => {
          this.isResettingToDraft.set(false);
          this.toastService.error(error.message || 'Failed to reset internal transfer to draft');
        },
      });
  }

  openEditModal(): void {
    const current = this.transfer();
    if (!current) return;

    const modalRef = this.modalService.open(AddEditInternalTransferModalComponent, {
      backdrop: 'static',
      centered: true,
      size: 'md',
    });
    modalRef.componentInstance.transfer = {
      id: current.id,
      name: current.name || '',
      date: current.date || '',
      amount: current.amount || 0,
      from_payment_type_id: current.from_payment_type_id || 0,
      source_payment: current.from_payment_type_name || '',
      to_payment_type_id: current.to_payment_type_id || 0,
      to_payment: current.to_payment_type_name || '',
      narration: current.narration,
      state: current.state,
    };
    modalRef.result
      .then((saved: boolean) => {
        if (saved) {
          this.loadTransferDetail(current.id);
        }
      })
      .catch(() => {});
  }

  goBack(): void {
    void this.router.navigate(['/client-accounting/internal-transfers']);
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

  getTotalDebit(): number {
    return (this.transfer()?.journal_items ?? []).reduce(
      (acc, item) => acc + this.commonHelper.toNumber(item.debit),
      0,
    );
  }

  getTotalCredit(): number {
    return (this.transfer()?.journal_items ?? []).reduce(
      (acc, item) => acc + this.commonHelper.toNumber(item.credit),
      0,
    );
  }
}
