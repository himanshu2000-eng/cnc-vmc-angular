import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap';
import { Observable, Subject, catchError, map, of, startWith, switchMap, take, takeUntil } from 'rxjs';
import { AuthService } from '../../../../../core/services/auth.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { extractApiErrorMessage, isApiSuccess } from '../../../../../core/utils/api-error.util';
import { ConfirmModalComponent } from '../../../../../shared/components/confirm-modal/confirm-modal.component';
import { ReconciledJournalItemsModalComponent } from '../../../../../shared/components/reconciled-journal-items-modal/reconciled-journal-items-modal.component';
import { ReconciledJournalItem } from '../../../../../shared/components/reconciled-journal-items-modal/reconciled-journal-items.model';
import { CommonHelperService } from '../../../../../shared/services/common-helper.service';
import {
  AdminJournalEntryReconciliationCandidate,
  AvailableJournalEntryPayment,
  JournalEntryDetailData,
} from '../journal-entries.model';
import { AdminJournalEntriesService } from '../journal-entries.service';
import {
  buildEntityRoute,
  ENTITY_LINK_ORIGIN_KEY,
  EntityLinkOrigin,
  readEntityLinkOrigin,
} from '../../../../../shared/utils/entity-route.util';
import { AddEditAdminJournalEntryModalComponent } from '../add-edit-journal-entry-modal/add-edit-journal-entry-modal.component';
import {
  PaymentAllocationDetailModalComponent,
  PaymentAllocationModalResult,
} from '../../../../../shared/components/payment-allocation-detail-modal/payment-allocation-detail-modal.component';

interface AvailablePaymentsState {
  payments?: AvailableJournalEntryPayment[];
  loading?: boolean;
  error?: string;
}

@Component({
  selector: 'app-admin-journal-entry-detail',
  standalone: false,
  templateUrl: './journal-entry-detail.component.html',
  styleUrl: './journal-entry-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminJournalEntryDetailComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly journalService = inject(AdminJournalEntriesService);
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly authService = inject(AuthService);

  private readonly availablePaymentsMoveId = new Subject<number | null>();

  readonly availablePayments = toSignal(this.availablePaymentsMoveId.pipe(
    switchMap((moveId): Observable<AvailablePaymentsState> => {
      if (moveId === null) return of({});

      const fallback = 'Unable to load available payments.';
      return this.journalService.getAvailablePayments(moveId).pipe(
        map(response => isApiSuccess(response)
          ? { payments: response.data ?? [] }
          : { error: response?.message || fallback }),
        catchError(error => of({ error: extractApiErrorMessage(error, fallback) })),
        startWith({ loading: true }),
      );
    }),
  ), { initialValue: {} });

  readonly journalEntry = signal<JournalEntryDetailData | null>(null);
  readonly matchingJournalEntryOrigin = computed<EntityLinkOrigin | null>(() => {
    const entry = this.journalEntry();
    if (!entry) return null;

    return {
      label: this.breadcrumbLabel,
      commands: this.origin?.commands ?? ['/accounting', 'journal-entries'],
      iconSrc: this.breadcrumbIcon,
      recordLabel: entry.journal_entry_name || ('Journal Entry #' + entry.journal_entry_id),
      recordCommands: buildEntityRoute('admin-journal-entry', entry.journal_entry_id) ?? undefined,
      recordState: this.origin ? { [ENTITY_LINK_ORIGIN_KEY]: this.origin } : undefined,
    };
  });
  readonly isLoading = signal(false);
  readonly isConfirming = signal(false);
  readonly isResettingToDraft = signal(false);
  readonly showReconciliationCandidates = signal(false);
  readonly isLoadingReconciliationCandidates = signal(false);
  readonly reconciliationCandidates = signal<AdminJournalEntryReconciliationCandidate[]>([]);
  readonly reconciliationCandidatesError = signal<string | null>(null);
  readonly reconcilingCandidateMoveId = signal<number | null>(null);
  readonly reconcilingPaymentId = signal<number | null>(null);
  readonly unreconcilingPaymentId = signal<number | null>(null);
  readonly showReconciledItems = signal(false);
  private candidateRequestVersion = 0;
  private reconciledItemsModalRef: NgbModalRef | null = null;
  private paymentAllocationModalRef: NgbModalRef | null = null;

  moveId: number | null = null;
  origin: EntityLinkOrigin | null = null;
  type: 'customer' | 'vendor' = 'customer';
  private navigationState: Record<string, unknown> | null = null;

  get breadcrumbLabel(): string {
    return this.origin?.label || 'Journal Entries';
  }

  get breadcrumbIcon(): string {
    return this.origin?.iconSrc || 'assets/account/accounting.png';
  }

  get isVendor(): boolean {
    return this.type === 'vendor';
  }

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const navState = (this.router.getCurrentNavigation()?.extras.state ?? history.state) as
        | Record<string, unknown>
        | undefined;
      this.origin = readEntityLinkOrigin(this.router);
      this.navigationState = navState ?? null;
      this.type = this.resolveJournalType(navState);

      const id = Number(params.get('id'));
      if (!Number.isFinite(id) || id <= 0) {
        this.toastService.error('Journal entry ID not found');
        this.goBack();
        return;
      }
      this.reconciledItemsModalRef?.dismiss();
      this.moveId = id;
      this.journalEntry.set(null);
      this.resetReconciliationCandidates();
      this.loadJournalEntry(id);
    });
  }

  loadJournalEntry(moveId: number): void {
    if (this.moveId !== moveId) return;
    this.availablePaymentsMoveId.next(null);
    this.isLoading.set(true);
    this.journalService
      .getJournalEntryDetails(moveId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (this.moveId !== moveId) return;
          this.isLoading.set(false);
          const data = (response as any).data || (('journal_entry_id' in response) ? (response as any) : null);
          if (response.status === false || !data) {
            this.toastService.error(
              response.message?.trim() || 'Failed to load journal entry details',
            );
            return;
          }
          this.journalEntry.set(data);
          if (data.is_manual_direct_entry === true && !data.is_netting_off &&
              this.isConfirmed(data.journal_entry_status) && !this.isFromPaymentOrigin() &&
              this.canReconcileJournalEntries()) {
            this.availablePaymentsMoveId.next(moveId);
            this.loadReconciliationCandidates(moveId);
          } else {
            this.resetReconciliationCandidates();
          }
        },
        error: (error: Error) => {
          if (this.moveId !== moveId) return;
          this.isLoading.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to load journal entry details');
        },
      });
  }

  canReconcileJournalEntries(): boolean {
    return this.authService.hasPermission('admin_manage_subscription');
  }

  reconcilePayment(paymentId: number): void {
    const moveId = this.moveId;
    if (moveId === null || !this.canReconcileJournalEntries() || this.isActionLoading()) return;

    const fallback = 'Payment could not be reconciled.';
    this.reconcilingPaymentId.set(paymentId);
    this.journalService.reconcilePayment(moveId, paymentId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => {
          this.reconcilingPaymentId.set(null);
          if (!isApiSuccess(response)) {
            this.toastService.error(response?.message || fallback);
            return;
          }

          this.toastService.success(response.message || 'Payment reconciled successfully.');
          if (this.moveId !== moveId) return;
          this.resetReconciliationCandidates();
          this.loadJournalEntry(moveId);
        },
        error: (error: unknown) => {
          this.reconcilingPaymentId.set(null);
          this.toastService.error(extractApiErrorMessage(error, fallback));
        },
      });
  }

  openLinkedPayment(payment: NonNullable<JournalEntryDetailData['linked_payments']>[number]): void {
    if (this.isLoading() || this.isActionLoading()) return;

    const commands = buildEntityRoute(payment.is_out ? 'vendor-payment' : 'payment', payment.id);
    if (!commands) return;

    if (this.navigationState?.['paymentId'] === payment.id) {
      void this.router.navigate(commands, { state: this.origin?.recordState ?? this.navigationState });
      return;
    }

    const journalOrigin = this.matchingJournalEntryOrigin();
    if (!journalOrigin) return;

    void this.router.navigate(commands, {
      state: {
        [ENTITY_LINK_ORIGIN_KEY]: {
          ...journalOrigin,
          recordState: this.navigationState ?? journalOrigin.recordState,
        },
      },
    });
  }

  openPaymentDetails(payment: NonNullable<JournalEntryDetailData['linked_payments']>[number]): void {
    const entry = this.journalEntry();
    const modalRef = this.modalService.open(PaymentAllocationDetailModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    this.paymentAllocationModalRef = modalRef;
    const modal = modalRef.componentInstance as PaymentAllocationDetailModalComponent;
    modal.payment = {
      payment_id: payment.id,
      payment_name: payment.name,
      payment_date: payment.payment_date ?? null,
      amount: payment.amount ?? null,
      amount_allocated: payment.amount_allocated ?? null,
    };
    modal.journalEntryName =
      entry?.journal_entry_name || (entry ? 'Journal Entry #' + entry.journal_entry_id : null);
    modal.showPaymentDetails = true;
    modal.keepOpenOnDelete = true;
    modal.canDelete =
      !this.isLoading() &&
      !this.isActionLoading() &&
      this.canReconcileJournalEntries() &&
      entry?.is_manual_direct_entry === true &&
      entry?.is_netting_off !== true;

    modal.deleteRequest
      .pipe(takeUntil(modalRef.hidden), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.confirmUnreconcilePayment(modalRef, payment));

    modalRef.result.then(
      (result: PaymentAllocationModalResult) => {
        this.paymentAllocationModalRef = null;
        if (result?.action === 'view') {
          this.openLinkedPayment(payment);
        }
      },
      () => {
        this.paymentAllocationModalRef = null;
      },
    );
  }

  private confirmUnreconcilePayment(
    modalRef: NgbModalRef,
    payment: NonNullable<JournalEntryDetailData['linked_payments']>[number],
  ): void {
    const moveId = Number(this.journalEntry()?.journal_entry_id ?? this.moveId);
    if (
      !Number.isFinite(moveId) ||
      moveId <= 0 ||
      this.paymentAllocationModalRef !== modalRef ||
      !this.canReconcileJournalEntries() ||
      this.isLoading() ||
      this.isActionLoading()
    ) {
      return;
    }

    const confirmation = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    confirmation.componentInstance.title = 'Delete Payment Allocation?';
    confirmation.componentInstance.message =
      'Are you sure you want to remove this payment allocation? This action cannot be undone.';
    confirmation.componentInstance.confirmLabel = 'Unreconcile';
    confirmation.componentInstance.cancelLabel = 'Cancel';
    confirmation.componentInstance.variant = 'destructive';

    confirmation.result
      .then((confirmed) => {
        if (confirmed && this.moveId === moveId && this.paymentAllocationModalRef === modalRef) {
          this.unreconcilePaymentAllocation(modalRef, moveId, payment);
        }
      })
      .catch(() => {});
  }

  private unreconcilePaymentAllocation(
    modalRef: NgbModalRef,
    moveId: number,
    payment: NonNullable<JournalEntryDetailData['linked_payments']>[number],
  ): void {
    if (this.unreconcilingPaymentId() !== null) return;

    const fallback = 'Payment allocation could not be unreconciled.';
    this.unreconcilingPaymentId.set(payment.id);
    this.journalService
      .unreconcileDirectJePayment(moveId, payment.id)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.unreconcilingPaymentId.set(null);
          if (!isApiSuccess(response)) {
            this.toastService.error(response?.message || fallback);
            return;
          }

          this.toastService.success(response.message || 'Payment allocation unreconciled successfully.');
          if (this.moveId !== moveId) return;
          if (this.paymentAllocationModalRef === modalRef) {
            modalRef.close();
          }
          this.resetReconciliationCandidates();
          this.loadJournalEntry(moveId);
        },
        error: (error: unknown) => {
          this.unreconcilingPaymentId.set(null);
          this.toastService.error(extractApiErrorMessage(error, fallback));
        },
      });
  }

  canShowReconciledItems(entry: JournalEntryDetailData): boolean {
    return entry.has_reconciled_items === true &&
      this.canReconcileJournalEntries() &&
      !this.isFromPaymentOrigin();
  }

  toggleReconciledItems(): void {
    const entry = this.journalEntry();
    if (!entry || !this.canShowReconciledItems(entry) || this.reconciledItemsModalRef) return;

    const modalRef = this.modalService.open(ReconciledJournalItemsModalComponent, {
      centered: true,
      size: 'xl',
      scrollable: true,
    });
    const modal = modalRef.componentInstance as ReconciledJournalItemsModalComponent;
    const isNettingOff = entry.is_netting_off === true;
    const directOnly = !isNettingOff && entry.is_manual_direct_entry === true;
    this.reconciledItemsModalRef = modalRef;
    this.showReconciledItems.set(true);
    modal.canUnreconcile.set(true);
    modal.isNettingOff.set(isNettingOff);
    modal.showDescription.set(isNettingOff);
    modal.groupUnreconcile = !directOnly;
    modal.directEntryMoveId.set(directOnly ? entry.journal_entry_id : null);
    modal.retry.pipe(takeUntil(modalRef.hidden), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadReconciledItems(entry.journal_entry_id, modalRef, modal));
    if (directOnly) {
      modal.unreconcileAllocations.pipe(takeUntil(modalRef.hidden), takeUntilDestroyed(this.destroyRef))
        .subscribe((ids) => this.confirmUnreconcile(
          entry.journal_entry_id, { partial_reconcile_ids: ids }, modalRef, modal,
        ));
    } else {
      modal.unreconcile.pipe(takeUntil(modalRef.hidden), takeUntilDestroyed(this.destroyRef))
        .subscribe((ids) => this.confirmUnreconcile(
          entry.journal_entry_id, { move_line_ids: ids }, modalRef, modal,
        ));
    }

    const close = () => {
      if (this.reconciledItemsModalRef !== modalRef) return;
      this.reconciledItemsModalRef = null;
      this.showReconciledItems.set(false);
    };
    void modalRef.result.then(close, close);
    this.loadReconciledItems(entry.journal_entry_id, modalRef, modal);
  }

  private confirmUnreconcile(
    moveId: number,
    selection: { move_line_ids: number[] } | { partial_reconcile_ids: number[] },
    modalRef: NgbModalRef,
    modal: ReconciledJournalItemsModalComponent,
  ): void {
    const isNettingOff = modal.isNettingOff();
    const directOnly = 'partial_reconcile_ids' in selection;
    const ids = directOnly ? selection.partial_reconcile_ids : selection.move_line_ids;
    if (this.moveId !== moveId || !this.canReconcileJournalEntries() ||
        !ids.length || modal.isUnreconciling()) return;

    const confirmation = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    confirmation.componentInstance.title = isNettingOff
      ? 'Are you sure you want to unreconcile this Netting-off?'
      : directOnly ? 'Unreconcile Selected Items' : 'Unreconcile Reconciliation Group';
    confirmation.componentInstance.message = isNettingOff
      ? 'Only the selected Netting-off leg allocation(s) will be unreconciled. Other reconciliation allocations will remain intact.'
      : directOnly ? 'Unreconcile the selected items from this journal entry?'
      : 'Unreconcile all Journal Items in the connected reconciliation group?';
    confirmation.componentInstance.confirmLabel = 'Unreconcile';
    if (isNettingOff) {
      confirmation.componentInstance.variant = 'destructive';
    } else {
      confirmation.componentInstance.cancelLabel = 'Cancel';
      confirmation.componentInstance.confirmBtnClass = 'btn-danger';
    }

    modal.isUnreconciling.set(true);
    void confirmation.result.then(
      (confirmed) => {
        if (confirmed && this.moveId === moveId && this.reconciledItemsModalRef === modalRef) {
          this.unreconcileJournalItems(moveId, selection, modalRef, modal);
        } else {
          modal.isUnreconciling.set(false);
        }
      },
      () => modal.isUnreconciling.set(false),
    );
  }

  private unreconcileJournalItems(
    moveId: number,
    selection: { move_line_ids: number[] } | { partial_reconcile_ids: number[] },
    modalRef: NgbModalRef,
    modal: ReconciledJournalItemsModalComponent,
  ): void {
    const fallback = 'Journal Items could not be unreconciled.';
    this.journalService.unreconcileAdminJournalEntry(moveId, selection)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          modal.isUnreconciling.set(false);
          if (!isApiSuccess(response)) {
            this.toastService.error(response?.message || fallback);
            return;
          }

          this.toastService.success(response.message || 'Journal Items unreconciled successfully.');
          if (this.moveId !== moveId) return;

          if (this.reconciledItemsModalRef === modalRef) modalRef.close();
          this.resetReconciliationCandidates();
          this.loadJournalEntry(moveId);
        },
        error: (error: unknown) => {
          modal.isUnreconciling.set(false);
          this.toastService.error(extractApiErrorMessage(error, fallback));
        },
      });
  }

  private loadReconciledItems(
    moveId: number,
    modalRef: NgbModalRef,
    modal: ReconciledJournalItemsModalComponent,
  ): void {
    if (modal.isLoading() || this.reconciledItemsModalRef !== modalRef) return;

    const fallback = 'Unable to load reconciled Journal Items.';
    modal.error.set(null);
    modal.isLoading.set(true);
    this.journalService.getDirectJournalEntryReconciledItems(moveId, modal.directEntryMoveId() !== null)
      .pipe(take(1), takeUntil(modalRef.hidden), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          modal.isLoading.set(false);
          if (!isApiSuccess(response)) {
            modal.error.set(response.message || fallback);
            return;
          }

          const uniqueItems = new Map<number, ReconciledJournalItem>();
          for (const item of Array.isArray(response.data) ? response.data : []) {
            const lineId = Number(item.move_line_id);
            if (Number.isFinite(lineId)) {
              uniqueItems.set(lineId, item);
            }
          }
          modal.items.set([...uniqueItems.values()]);
        },
        error: (error: unknown) => {
          modal.isLoading.set(false);
          modal.error.set(extractApiErrorMessage(error, fallback));
        },
      });
  }

  retryReconciliationCandidates(): void {
    if (this.moveId !== null && !this.isLoadingReconciliationCandidates()) {
      this.loadReconciliationCandidates(this.moveId);
    }
  }

  private resetReconciliationCandidates(): void {
    this.candidateRequestVersion++;
    this.showReconciliationCandidates.set(false);
    this.isLoadingReconciliationCandidates.set(false);
    this.reconciliationCandidates.set([]);
    this.reconciliationCandidatesError.set(null);
  }

  private loadReconciliationCandidates(moveId: number): void {
    const requestVersion = ++this.candidateRequestVersion;
    this.showReconciliationCandidates.set(true);
    this.isLoadingReconciliationCandidates.set(true);
    this.reconciliationCandidatesError.set(null);
    this.journalService.getAdminJournalEntryReconciliationList(moveId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestVersion !== this.candidateRequestVersion) return;
          this.isLoadingReconciliationCandidates.set(false);
          if (!isApiSuccess(response)) {
            // The API excludes generated and other ineligible Journal Entries.
            this.showReconciliationCandidates.set(false);
            return;
          }

          const candidates = Array.isArray(response.data) ? response.data : [];
          const uniqueMatches = new Map(candidates.map((candidate) => [
            `${candidate.move_line_id}:${candidate.selected_move_line_id}`,
            candidate,
          ]));
          this.reconciliationCandidates.set([...uniqueMatches.values()]);
        },
        error: (error: unknown) => {
          if (requestVersion !== this.candidateRequestVersion) return;
          this.isLoadingReconciliationCandidates.set(false);
          this.reconciliationCandidatesError.set(
            extractApiErrorMessage(error, 'Unable to load matching Journal Entries.'),
          );
        },
      });
  }

  reconcileJournalEntries(candidate: AdminJournalEntryReconciliationCandidate): void {
    const selectedMoveId = this.moveId;
    const candidateMoveId = Number(candidate.move_id);
    if (
      selectedMoveId === null ||
      !Number.isFinite(candidateMoveId) ||
      candidateMoveId <= 0 ||
      candidateMoveId === selectedMoveId ||
      !this.canReconcileJournalEntries() ||
      !this.isConfirmed(this.journalEntry()?.journal_entry_status) ||
      this.isLoading() ||
      this.isActionLoading()
    ) return;

    this.reconcilingCandidateMoveId.set(candidateMoveId);
    this.journalService.reconcileAdminJournalEntry({
      selected_move_id: selectedMoveId,
      candidate_move_id: candidateMoveId,
    })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.reconcilingCandidateMoveId.set(null);
          if (!isApiSuccess(response)) {
            this.toastService.error(response?.message || 'Journal Entries could not be reconciled.');
            return;
          }

          this.toastService.success(response.message || 'Journal Entries reconciled successfully.');
          if (this.moveId !== selectedMoveId) return;
          this.resetReconciliationCandidates();
          this.loadJournalEntry(selectedMoveId);
        },
        error: (error: unknown) => {
          this.reconcilingCandidateMoveId.set(null);
          this.toastService.error(
            extractApiErrorMessage(error, 'Journal Entries could not be reconciled.'),
          );
        },
      });
  }

  canShowJournalActions(): boolean {
    if (!this.isFromPaymentOrigin()) {
      return true;
    }
    if (this.isVendor) {
      return this.authService.canManagePayments() || this.authService.canManageBills();
    }
    return this.authService.canManagePayments() || this.authService.canManageInvoices();
  }

  openEditModal(): void {
    const entry = this.journalEntry();
    const moveId = Number(entry?.journal_entry_id ?? this.moveId);
    if (
      !this.canShowJournalActions() ||
      !entry ||
      !Number.isFinite(moveId) ||
      moveId <= 0 ||
      this.isActionLoading()
    ) {
      return;
    }

    const modalRef = this.modalService.open(AddEditAdminJournalEntryModalComponent, {
      backdrop: 'static',
      centered: true,
      size: 'xl',
      keyboard: false,
    });

    modalRef.componentInstance.moveId = moveId;
    modalRef.componentInstance.initialData = entry;

    modalRef.result
      .then((saved: boolean) => {
        if (saved) {
          this.loadJournalEntry(moveId);
        }
      })
      .catch(() => {});
  }

  confirmJournalEntry(): void {
    const entry = this.journalEntry();
    const moveId = Number(entry?.journal_entry_id ?? this.moveId);
    if (
      !this.canShowJournalActions() ||
      !entry ||
      !Number.isFinite(moveId) ||
      moveId <= 0 ||
      this.isActionLoading()
    ) {
      return;
    }

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Confirm Journal Entry';
    modalRef.componentInstance.message = 'Are you sure you want to confirm this journal entry?';
    modalRef.componentInstance.confirmLabel = 'Confirm';
    modalRef.componentInstance.cancelLabel = 'Cancel';
    modalRef.componentInstance.variant = 'primary';
    modalRef.componentInstance.iconName = 'check';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) {
          this.executeConfirmJournalEntry(moveId);
        }
      })
      .catch(() => {});
  }

  resetToDraft(): void {
    const entry = this.journalEntry();
    const moveId = Number(entry?.journal_entry_id ?? this.moveId);
    if (
      !this.canShowJournalActions() ||
      !entry ||
      !Number.isFinite(moveId) ||
      moveId <= 0 ||
      this.isActionLoading()
    ) {
      return;
    }

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Reset to Draft';
    modalRef.componentInstance.message =
      'Are you sure you want to reset this journal entry to draft?';
    modalRef.componentInstance.confirmLabel = 'Reset to Draft';
    modalRef.componentInstance.cancelLabel = 'Cancel';
    modalRef.componentInstance.variant = 'warning';
    modalRef.componentInstance.iconName = 'refresh-cw';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) {
          this.executeResetToDraft(moveId);
        }
      })
      .catch(() => {});
  }

  private executeConfirmJournalEntry(moveId: number): void {
    this.isConfirming.set(true);
    this.journalService
      .confirmJournalEntry(moveId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isConfirming.set(false);
          this.toastService.success(response?.message || 'Journal entry confirmed successfully');
          this.loadJournalEntry(moveId);
        },
        error: (error: Error) => {
          this.isConfirming.set(false);
          this.toastService.error(error?.message || 'Failed to confirm journal entry');
        },
      });
  }

  private executeResetToDraft(moveId: number): void {
    this.isResettingToDraft.set(true);
    this.journalService
      .draftJournalEntry(moveId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isResettingToDraft.set(false);
          this.toastService.success(response?.message || 'Journal entry reset to draft successfully');
          this.loadJournalEntry(moveId);
        },
        error: (error: Error) => {
          this.isResettingToDraft.set(false);
          this.toastService.error(error?.message || 'Failed to reset journal entry to draft');
        },
      });
  }

  backToOriginRecord(): void {
    const origin = this.origin;
    if (!origin?.recordCommands) return;
    void this.router.navigate(origin.recordCommands, { state: origin.recordState });
  }

  goBack(): void {
    if (this.origin?.commands) {
      void this.router.navigate(this.origin.commands, {
        state: this.navigationState ?? undefined,
      });
      return;
    }
    void this.router.navigate(['/accounting/journal-entries']);
  }

  isActionLoading(): boolean {
    return this.isConfirming() || this.isResettingToDraft() ||
      this.reconcilingCandidateMoveId() !== null || this.reconcilingPaymentId() !== null ||
      this.unreconcilingPaymentId() !== null;
  }

  isDraft(status: string | null | undefined): boolean {
    return (status || '').trim().toLowerCase() === 'draft';
  }

  isConfirmed(status: string | null | undefined): boolean {
    const s = (status || '').trim().toLowerCase();
    return s === 'confirm' || s === 'confirmed' || s === 'posted';
  }

  getStateLabel(state: string | null | undefined): string {
    return this.commonHelper.getStateLabel(state);
  }

  getStatusTone(state: string | null | undefined): string {
    return this.commonHelper.getStatusTone(state);
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount);
  }

  getJournalTotalDebit(): number {
    return (this.journalEntry()?.journal_items ?? []).reduce(
      (total, item) => total + this.commonHelper.toNumber(item.debit),
      0,
    );
  }

  getJournalTotalCredit(): number {
    return (this.journalEntry()?.journal_items ?? []).reduce(
      (total, item) => total + this.commonHelper.toNumber(item.credit),
      0,
    );
  }

  showReconciliationSection(): boolean {
    const entry = this.journalEntry();
    return entry?.is_manual_direct_entry === true && !entry.is_netting_off &&
      this.isConfirmed(entry.journal_entry_status) && !this.isFromPaymentOrigin() &&
      this.canReconcileJournalEntries();
  }

  reconciliationTotalAmount(): number {
    return this.commonHelper.toNumber(this.journalEntry()?.reconciliation_summary?.total_amount);
  }

  reconciliationReconciledAmount(): number {
    return this.commonHelper.toNumber(this.journalEntry()?.reconciliation_summary?.reconciled_amount);
  }

  reconciliationRemainingAmount(): number {
    return this.commonHelper.toNumber(this.journalEntry()?.reconciliation_summary?.remaining_amount);
  }

  private isFromPaymentOrigin(): boolean {
    const cmds = (this.origin?.commands ?? []).join('/').toLowerCase();
    const label = (this.origin?.label ?? '').toLowerCase();
    return cmds.includes('/payments') || label.includes('payment');
  }

  private resolveJournalType(
    navState: Record<string, unknown> | undefined,
  ): 'customer' | 'vendor' {
    if (navState?.['type'] === 'vendor' || navState?.['type'] === 'customer') {
      return navState['type'];
    }
    const cmds = (this.origin?.commands ?? []).join('/').toLowerCase();
    const label = (this.origin?.label ?? '').toLowerCase();
    if (cmds.includes('/vendors') || cmds.includes('/client-vendor') || label.includes('vendor')) {
      return 'vendor';
    }
    return 'customer';
  }
}
