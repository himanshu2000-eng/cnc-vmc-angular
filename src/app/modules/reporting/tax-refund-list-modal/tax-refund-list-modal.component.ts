import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../core/services/toast.service';
import { VatReportService } from '../vat-report/vat-report.service';

export interface TaxRefundItem {
  id: number;
  rec_id?: number;
  name: string;
  date: string;
  move_date?: string;
  state: string;
  state_name: string;
  refund_amount: number;
  credit_amount: number;
  deduction_amount?: number;
  payment_type_name?: string;
  payment_account_name?: string;
  ref?: string;
}

@Component({
  selector: 'app-tax-refund-list-modal',
  templateUrl: './tax-refund-list-modal.component.html',
  styleUrls: ['./tax-refund-list-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaxRefundListModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly vatReportService = inject(VatReportService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() statementId: number | null = null;
  @Input() statementName = '';
  @Input() reportType = 'vat';

  readonly isLoading = signal(false);
  readonly refundList = signal<TaxRefundItem[]>([]);

  ngOnInit(): void {
    if (this.statementId) {
      this.loadRefunds();
    }
  }

  loadRefunds(): void {
    this.isLoading.set(true);
    this.vatReportService
      .getTaxRefundList({ statement_id: this.statementId, page: 1, limit: 100 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response?.status === false) {
            this.toastService.error(response?.message || 'Failed to load tax refunds');
            return;
          }
          const list = Array.isArray(response?.data) ? response.data : [];
          this.refundList.set(list);
        },
        error: (error) => {
          this.isLoading.set(false);
          this.toastService.error(error?.error?.message || 'Failed to load tax refunds');
        },
      });
  }

  selectRefund(moveId: number): void {
    this.activeModal.close(moveId);
  }

  close(): void {
    this.activeModal.dismiss();
  }
}
