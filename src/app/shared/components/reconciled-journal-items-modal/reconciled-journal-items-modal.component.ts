import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { CommonHelperService } from '../../services/common-helper.service';
import { ReconciledJournalItem } from './reconciled-journal-items.model';

@Component({
  selector: 'app-reconciled-journal-items-modal',
  standalone: false,
  templateUrl: './reconciled-journal-items-modal.component.html',
  styleUrl: './reconciled-journal-items-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReconciledJournalItemsModalComponent {
  private readonly activeModal = inject(NgbActiveModal);
  private readonly commonHelper = inject(CommonHelperService);

  @Output() readonly retry = new EventEmitter<void>();
  @Output() readonly unreconcile = new EventEmitter<number[]>();
  @Output() readonly unreconcileAllocations = new EventEmitter<number[]>();
  @Input() groupUnreconcile = false;

  readonly directEntryMoveId = signal<number | null>(null);
  readonly items = signal<ReconciledJournalItem[]>([]);
  readonly eligibleDirectItems = computed(() =>
    this.directEntryMoveId() === null ? [] : this.items().filter((item) => item.partial_reconcile_ids?.length),
  );
  readonly selectedAllocationIds = computed(() => [...new Set(
    this.eligibleDirectItems()
      .filter((item) => this.selectedLineIds().has(item.move_line_id))
      .flatMap((item) => (item.partial_reconcile_ids ?? []).flatMap((allocation) => {
        const id = typeof allocation === 'number' ? allocation : allocation.partial_reconcile_id;
        return typeof id === 'number' && id > 0 ? [id] : [];
      })),
  )]);
  readonly totals = computed(() => this.items().reduce(
    (totals, item) => ({
      debit: totals.debit + this.commonHelper.toNumber(item.debit),
      credit: totals.credit + this.commonHelper.toNumber(item.credit),
    }),
    { debit: 0, credit: 0 },
  ));
  readonly showMatching = computed(() => this.items().some((item) => item.matching_number !== undefined));
  readonly isLoading = signal(false);
  readonly canUnreconcile = signal(false);
  readonly isNettingOff = signal(false);
  readonly showDescription = signal(false);
  readonly isUnreconciling = signal(false);
  readonly selectedLineIds = signal<ReadonlySet<number>>(new Set());
  readonly allDirectItemsSelected = computed(() =>
    this.eligibleDirectItems().length > 0 &&
    this.eligibleDirectItems().every((item) => this.selectedLineIds().has(item.move_line_id)),
  );
  readonly showUnreconcile = computed(() =>
    this.canUnreconcile() && (
      this.groupUnreconcile
        ? this.selectedLineIds().size > 0
        : this.selectedLineIds().size >= (this.isNettingOff() ? 1 : 2)
    ),
  );
  readonly error = signal<string | null>(null);

  selectAllDirectItems(checked: boolean): void {
    this.selectedLineIds.set(new Set(checked ? this.eligibleDirectItems().map((item) => item.move_line_id) : []));
  }

  selectLine(lineId: number, checked: boolean): void {
    this.selectedLineIds.update((selected) => {
      const next = new Set(selected);
      if (checked) {
        next.add(lineId);
      } else {
        next.delete(lineId);
      }
      return next;
    });
  }

  requestUnreconcile(): void {
    if (!this.canUnreconcile()) return;
    if (this.directEntryMoveId() !== null) {
      const allocationIds = this.selectedAllocationIds();
      if (allocationIds.length) this.unreconcileAllocations.emit(allocationIds);
      return;
    }
    this.unreconcile.emit([...this.selectedLineIds()]);
  }

  close(): void {
    this.activeModal.dismiss();
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount);
  }

}
