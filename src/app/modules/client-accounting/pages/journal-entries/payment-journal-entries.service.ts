import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Subject, catchError, finalize, map, of, startWith, switchMap } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { extractApiErrorMessage, isApiSuccess } from '../../../../core/utils/api-error.util';
import { AvailablePaymentJournalEntry } from './journal-entries.model';
import { ClientJournalEntriesService } from './journal-entries.service';

@Injectable()
export class PaymentJournalEntriesService {
  private readonly journalService = inject(ClientJournalEntriesService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly paymentId = new Subject<number | null>();
  private readonly applying = signal(false);

  readonly isApplying = this.applying.asReadonly();
  readonly canApply = computed(() =>
    this.authService.canManageInvoices() ||
    this.authService.canManageBills() ||
    this.authService.canManageDebitInvoices(),
  );
  readonly entries = toSignal(
    this.paymentId.pipe(
      switchMap((paymentId) => {
        if (paymentId === null) return of([]);

        const fallback = 'Unable to load available Journal Entries.';
        return this.journalService.getAvailableJournalEntriesForPayment(paymentId).pipe(
          map((response) => {
            if (isApiSuccess(response)) return response.data ?? [];
            this.toastService.error(response.message || fallback);
            return [];
          }),
          catchError((error) => {
            this.toastService.error(extractApiErrorMessage(error, fallback));
            return of([]);
          }),
          startWith([]),
        );
      }),
    ),
    { initialValue: [] },
  );

  load(paymentId: number | null): void {
    this.paymentId.next(paymentId);
  }

  apply(paymentId: number, entry: AvailablePaymentJournalEntry, refresh: () => void): void {
    if (!this.canApply() || this.isApplying()) return;

    const fallback = 'Payment could not be reconciled.';
    this.applying.set(true);
    this.journalService.reconcilePayment(entry.move_id, paymentId, entry.source_line_ids).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.applying.set(false)),
    ).subscribe({
      next: (response) => {
        if (isApiSuccess(response)) {
          this.toastService.success(response.message || 'Payment reconciled successfully.');
        } else {
          this.toastService.error(response.message || fallback);
        }
        refresh();
      },
      error: (error) => {
        this.toastService.error(extractApiErrorMessage(error, fallback));
        refresh();
      },
    });
  }
}
