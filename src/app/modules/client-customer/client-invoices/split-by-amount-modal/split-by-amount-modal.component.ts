import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Input,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../core/services/toast.service';
import { ShiftViewService } from '../../../operation/components/operation-detail/tabs/shifts-list-tab/shift-view/shift-view.service';
import {
  AccountMoveSplitInvoiceItem,
  AccountMoveSplitMove,
  AccountMoveSplitSummary,
  SplitClientAccountMovePayload,
} from '../../client-customer.model';

@Component({
  selector: 'app-split-by-amount-modal',
  standalone: false,
  templateUrl: './split-by-amount-modal.component.html',
  styleUrl: './split-by-amount-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SplitByAmountModalComponent implements OnInit {
  // 1. Injected Dependencies
  readonly activeModal = inject(NgbActiveModal);
  private readonly shiftViewService = inject(ShiftViewService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  // 2. Inputs
  @Input() moveId: number | null = null;
  @Input() shiftId: number | null = null;
  @Input() splitId: number | null = null;
  @Input() totalInvoiceAmount = 0;
  @Input() move: AccountMoveSplitMove | null = null;
  @Input() split: AccountMoveSplitSummary | null = null;
  @Input() invoices: AccountMoveSplitInvoiceItem[] = [];

  // 3. Signals & State Variables
  readonly splitAmountInput = signal<number | null>(null);
  readonly isSplitting = signal(false);

  readonly resolvedTotalAmount = computed<number>(() => {
    if (Number.isFinite(this.totalInvoiceAmount) && this.totalInvoiceAmount > 0) {
      return this.totalInvoiceAmount;
    }
    const fromSplit = Number(this.split?.total_amount);
    if (Number.isFinite(fromSplit) && fromSplit > 0) return fromSplit;
    const fromMove = Number(this.move?.amount_total);
    if (Number.isFinite(fromMove) && fromMove > 0) return fromMove;
    return this.invoices.reduce(
      (acc, inv) => acc + (Number(inv.amount_total) || 0),
      0,
    );
  });

  readonly calculatedSplitsCount = computed<number>(() => {
    const total = this.resolvedTotalAmount();
    const amount = this.splitAmountInput();
    if (amount === null || !Number.isFinite(amount) || amount <= 0 || total <= 0) return 0;
    if (amount >= total) return 1;
    return Math.ceil(total / amount);
  });

  readonly calculatedSplitAmount = computed<number>(() => {
    const amount = this.splitAmountInput();
    if (amount === null || !Number.isFinite(amount) || amount <= 0) return 0;
    return amount;
  });

  readonly hasSplitError = computed<boolean>(() => {
    const total = this.resolvedTotalAmount();
    const amount = this.splitAmountInput();
    if (total <= 0) return true;
    if (amount === null || !Number.isFinite(amount) || amount <= 0) return true;
    if (amount >= total) return true;
    const count = this.calculatedSplitsCount();
    if (count < 2) return true;
    return false;
  });

  readonly isInvalid = computed<boolean>(() => {
    return this.splitAmountInput() !== null && this.hasSplitError();
  });

  readonly splitErrorMessage = computed<string>(() => {
    const total = this.resolvedTotalAmount();
    const amount = this.splitAmountInput();
    if (total <= 0) return 'Total amount must be greater than 0';
    if (amount === null || !Number.isFinite(amount)) return 'Please enter split amount';
    if (amount <= 0) return 'Split amount must be greater than 0';
    if (amount >= total) return 'Split amount must be less than total invoice amount';
    const count = this.calculatedSplitsCount();
    if (count < 2) return 'Must split into at least 2 invoices';
    return '';
  });

  // 4. Lifecycle Hooks
  ngOnInit(): void {
    this.splitAmountInput.set(null);
  }

  // 5. Public Template Methods
  onSplitInputChange(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    if (raw === '' || raw === null || raw === undefined) {
      this.splitAmountInput.set(null);
      return;
    }
    const num = Number(raw);
    this.splitAmountInput.set(Number.isFinite(num) ? num : null);
  }

  cancel(): void {
    if (!this.isSplitting()) {
      this.activeModal.dismiss();
    }
  }

  executeSplit(): void {
    if (this.hasSplitError() || this.isSplitting()) return;

    const parsedMoveId = Number(this.moveId ?? this.move?.id);
    if (!Number.isFinite(parsedMoveId) || parsedMoveId <= 0) {
      this.toastService.error('Invalid invoice ID');
      return;
    }

    const splitsCount = this.calculatedSplitsCount();
    const amountPerSplit = this.calculatedSplitAmount();
    const total = this.resolvedTotalAmount();

    this.isSplitting.set(true);

    const payload: SplitClientAccountMovePayload = {
      rec_id: parsedMoveId,
      move_id: parsedMoveId,
      id: parsedMoveId,
      number_of_splits: splitsCount,
      split_amount: amountPerSplit,
      total_amount: total,
      shift_id: this.shiftId ?? this.split?.shift_id ?? null,
      split_id: this.splitId ?? this.split?.split_id ?? null,
    };

    this.shiftViewService
      .splitClientAccountMove(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSplitting.set(false);
          if (response?.status === false) {
            this.toastService.error(
              response?.message || 'Failed to split invoice',
            );
            return;
          }
          this.toastService.success(
            response?.message || 'Invoice split successfully',
          );
          this.activeModal.close(true);
        },
        error: (err: { error?: { message?: string }; message?: string }) => {
          this.isSplitting.set(false);
          this.toastService.error(
            err?.error?.message || err?.message || 'Failed to split invoice',
          );
        },
      });
  }
}
