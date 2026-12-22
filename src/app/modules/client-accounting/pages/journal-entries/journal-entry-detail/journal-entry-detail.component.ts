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
import { Observable, Subject, catchError, map, of, startWith, switchMap, take } from 'rxjs';
import { AuthService } from '../../../../../core/services/auth.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { extractApiErrorMessage, isApiSuccess } from '../../../../../core/utils/api-error.util';
import { ConfirmModalComponent } from '../../../../../shared/components/confirm-modal/confirm-modal.component';
import { CommonHelperService } from '../../../../../shared/services/common-helper.service';
import {
  ClientJournalEntryReconciliationCandidate,
  JournalEntryDetailData,
  AvailableJournalEntryPayment,
} from '../journal-entries.model';
import { ClientJournalEntriesService } from '../journal-entries.service';
import {
  buildEntityRoute,
  ENTITY_LINK_ORIGIN_KEY,
  EntityLinkOrigin,
  readEntityLinkOrigin,
} from '../../../../../shared/utils/entity-route.util';
import { AddEditJournalEntryModalComponent } from '../add-edit-journal-entry-modal/add-edit-journal-entry-modal.component';
import { ReconciledJournalItemsModalComponent } from '../../../../../shared/components/reconciled-journal-items-modal/reconciled-journal-items-modal.component';
import { ReconciledJournalItem } from '../../../../../shared/components/reconciled-journal-items-modal/reconciled-journal-items.model';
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
  selector: 'app-journal-entry-detail',
  standalone: false,
  templateUrl: './journal-entry-detail.component.html',
  styleUrl: './journal-entry-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JournalEntryDetailComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly journalService = inject(ClientJournalEntriesService);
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
      commands: this.origin?.commands ?? ['/client-accounting', 'journal-entries'],
      iconSrc: this.breadcrumbIcon,
      recordLabel: entry.journal_entry_name || ('Journal Entry #' + entry.journal_entry_id),
      recordCommands: buildEntityRoute('client-journal-entry', entry.journal_entry_id) ?? undefined,
      recordState: this.origin ? { [ENTITY_LINK_ORIGIN_KEY]: this.origin } : undefined,
    };
  });
  readonly isLoading = signal(false);
  readonly isConfirming = signal(false);
  readonly isResettingToDraft = signal(false);
  readonly showReconciledItems = signal(false);
  readonly isLoadingReconciledItems = signal(false);
  readonly reconciledItems = signal<ReconciledJournalItem[]>([]);
  readonly reconciledItemsError = signal<string | null>(null);
  readonly showReconciliationCandidates = signal(false);
  readonly isLoadingReconciliationCandidates = signal(false);
  readonly reconciliationCandidates = signal<ClientJournalEntryReconciliationCandidate[]>([]);
  readonly reconciliationCandidatesError = signal<string | null>(null);
  readonly reconcilingCandidateMoveId = signal<number | null>(null);
  readonly reconcilingPaymentId = signal<number | null>(null);
  readonly unreconcilingPaymentId = signal<number | null>(null);
  private reconciledItemsRequestMoveId: number | null = null;
  private loadedCandidateMoveId: number | null = null;
  private candidateRequestMoveId: number | null = null;
  private reconciledItemsModalRef: NgbModalRef | null = null;

  moveId: number | null = null;
  origin: EntityLinkOrigin | null = null;
  type: 'customer' | 'vendor' = 'customer';
  paymentId: number | string | null = null;
  paymentName: string | null = null;
  statementId: number | string | null = null;
  statementName: string | null = null;
  returnUrl: string | null = null;
  reportType: 'vat' | 'gst' = 'vat';
  isRefund = false;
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
    const navState = (this.router.getCurrentNavigation()?.extras.state ?? history.state) as
      | Record<string, unknown>
      | undefined;
    if (navState) {
      if (navState['type'] === 'vendor' || navState['type'] === 'customer') {
        this.type = navState['type'];
      }
      if ('paymentId' in navState) this.paymentId = (navState['paymentId'] as number | string | null) ?? null;
      if ('paymentName' in navState) this.paymentName = (navState['paymentName'] as string | null) ?? null;
      if ('statementId' in navState) this.statementId = (navState['statementId'] as number | string | null) ?? null;
      if ('statementName' in navState) this.statementName = (navState['statementName'] as string | null) ?? null;
      if ('returnUrl' in navState) this.returnUrl = (navState['returnUrl'] as string | null) ?? null;
      if ('reportType' in navState && (navState['reportType'] === 'gst' || navState['reportType'] === 'vat')) {
        this.reportType = navState['reportType'];
      }
      if ('isRefund' in navState) {
        this.isRefund = Boolean(navState['isRefund']);
      }
    }
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const routeState = (this.router.getCurrentNavigation()?.extras.state ?? history.state) as
        | Record<string, unknown>
        | undefined;
      this.origin = readEntityLinkOrigin(this.router);
      this.navigationState = routeState ?? null;
      this.type = this.resolveJournalType(routeState);
      const id = Number(params.get('id'));
      if (!Number.isFinite(id) || id <= 0) {
        this.toastService.error('Journal entry ID not found');
        this.goBack();
        return;
      }
      this.reconciledItemsModalRef?.dismiss();
      this.reconciledItemsModalRef = null;
      this.moveId = id;
      this.journalEntry.set(null);
      this.showReconciledItems.set(false);
      this.reconciledItems.set([]);
      this.reconciledItemsError.set(null);
      this.isLoadingReconciledItems.set(false);
      this.reconciledItemsRequestMoveId = null;
      this.showReconciliationCandidates.set(false);
      this.reconciliationCandidates.set([]);
      this.reconciliationCandidatesError.set(null);
      this.isLoadingReconciliationCandidates.set(false);
      this.loadedCandidateMoveId = null;
      this.candidateRequestMoveId = null;
      this.loadJournalEntry(id);
    });
  }

  loadJournalEntry(moveId: number): void {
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
          if (this.canLoadDirectEntryMatches(data)) {
            this.availablePaymentsMoveId.next(moveId);
            this.loadReconciliationCandidates(moveId);
          } else {
            this.showReconciliationCandidates.set(false);
          }
        },
        error: (error: Error) => {
          if (this.moveId !== moveId) return;
          this.isLoading.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to load journal entry details');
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
    return (
      this.authService.canManagePayments() ||
      this.authService.canManageDebitInvoices() ||
      this.authService.canManageBrowserSales()
    );
  }

  openLinkedPayment(payment: NonNullable<JournalEntryDetailData['linked_payments']>[number]): void {
    if (this.isLoading() || this.isActionLoading()) return;

    const commands = buildEntityRoute(payment.is_out ? 'client-vendor-payment' : 'client-payment', payment.id);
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
    modalRef.componentInstance.payment = {
      payment_id: payment.id,
      payment_name: payment.name,
      payment_date: payment.payment_date ?? null,
      amount: payment.amount ?? null,
      amount_allocated: payment.amount_allocated ?? null,
    };
    modalRef.componentInstance.journalEntryName =
      entry?.journal_entry_name || (entry ? 'Journal Entry #' + entry.journal_entry_id : null);
    modalRef.componentInstance.showPaymentDetails = true;
    modalRef.componentInstance.canDelete =
      !this.isLoading() &&
      !this.isActionLoading() &&
      this.canReconcileJournalEntries() &&
      entry?.is_manual_direct_entry === true &&
      entry?.is_netting_off !== true;

    modalRef.result
      .then((result: PaymentAllocationModalResult) => {
        if (result?.action === 'view') {
          this.openLinkedPayment(payment);
        } else if (result?.action === 'delete') {
          this.confirmUnreconcilePayment(payment);
        }
      })
      .catch(() => {});
  }

  canShowReconciledItems(entry: JournalEntryDetailData): boolean {
    const count = Number(entry.reconciled_items_count ?? 0);

    return (
      entry.has_reconciled_items === true &&
      count > 0 &&
      !this.statementId
    );
  }

  canReconcileJournalEntries(): boolean {
    return (
      this.authService.canManageInvoices() ||
      this.authService.canManageBills() ||
      this.authService.canManageDebitInvoices()
    );
  }

  reconcilePayment(paymentId: number): void {
    const moveId = this.moveId;
    if (moveId === null || !this.canReconcileJournalEntries() || this.isActionLoading() ||
        this.reconcilingCandidateMoveId() !== null) return;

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
          this.loadedCandidateMoveId = null;
          this.reconciliationCandidates.set([]);
          this.reconciledItems.set([]);
          this.loadJournalEntry(moveId);
        },
        error: (error: unknown) => {
          this.reconcilingPaymentId.set(null);
          this.toastService.error(extractApiErrorMessage(error, fallback));
        },
      });
  }

  private confirmUnreconcilePayment(
    payment: NonNullable<JournalEntryDetailData['linked_payments']>[number],
  ): void {
    const moveId = Number(this.journalEntry()?.journal_entry_id ?? this.moveId);
    if (
      !Number.isFinite(moveId) ||
      moveId <= 0 ||
      !this.canReconcileJournalEntries() ||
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
    confirmation.componentInstance.confirmLabel = 'Delete';
    confirmation.componentInstance.variant = 'destructive';

    confirmation.result
      .then((confirmed) => {
        if (confirmed) {
          this.unreconcilePaymentAllocation(moveId, payment);
        }
      })
      .catch(() => {});
  }

  private unreconcilePaymentAllocation(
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
          this.reconciledItems.set([]);
          this.loadedCandidateMoveId = null;
          this.reconciliationCandidates.set([]);
          this.loadJournalEntry(moveId);
        },
        error: (error: unknown) => {
          this.unreconcilingPaymentId.set(null);
          this.toastService.error(extractApiErrorMessage(error, fallback));
        },
      });
  }

  reconcileJournalEntries(candidate: ClientJournalEntryReconciliationCandidate): void {
    const selectedMoveId = Number(this.journalEntry()?.journal_entry_id ?? this.moveId);
    const candidateMoveId = Number(candidate.move_id);
    if (
      !this.canReconcileJournalEntries() ||
      !Number.isFinite(selectedMoveId) ||
      selectedMoveId <= 0 ||
      !Number.isFinite(candidateMoveId) ||
      candidateMoveId <= 0 ||
      selectedMoveId === candidateMoveId ||
      this.reconcilingCandidateMoveId() !== null ||
      this.reconcilingPaymentId() !== null
    ) {
      return;
    }

    this.reconcilingCandidateMoveId.set(candidateMoveId);
    this.journalService
      .reconcileClientJournalEntry({
        selected_move_id: selectedMoveId,
        candidate_move_id: candidateMoveId,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.reconcilingCandidateMoveId.set(null);
          if (!isApiSuccess(response)) {
            this.toastService.error(
              response?.message || 'Journal Entries could not be reconciled.',
            );
            return;
          }

          this.toastService.success(response.message || 'Journal Entries reconciled successfully.');
          if (this.moveId !== selectedMoveId) return;
          this.loadedCandidateMoveId = null;
          this.reconciliationCandidates.set([]);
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

  toggleReconciledItems(): void {
    const moveId = Number(this.journalEntry()?.journal_entry_id ?? this.moveId);
    if (!Number.isFinite(moveId) || moveId <= 0) return;

    const modalRef = this.modalService.open(ReconciledJournalItemsModalComponent, {
      centered: true,
      size: 'xl',
      scrollable: true,
    });
    const modal = modalRef.componentInstance as ReconciledJournalItemsModalComponent;
    this.reconciledItemsModalRef = modalRef;
    this.showReconciledItems.set(true);
    const isNettingOff = this.journalEntry()?.is_netting_off === true;
    const directOnly = !isNettingOff && this.journalEntry()?.is_manual_direct_entry === true;
    modal.canUnreconcile.set(isNettingOff ? this.canUnreconcileNetOff() : this.canReconcileJournalEntries());
    modal.isNettingOff.set(isNettingOff);
    modal.showDescription.set(isNettingOff);
    modal.groupUnreconcile = !directOnly;
    modal.directEntryMoveId.set(directOnly ? moveId : null);
    this.syncReconciledItemsModal();
    modal.retry.subscribe(() => this.retryReconciledItems());
    if (directOnly) {
      modal.unreconcileAllocations.subscribe((ids) =>
        this.confirmUnreconcile(moveId, { partial_reconcile_ids: ids }, modal),
      );
    } else {
      modal.unreconcile.subscribe((lineIds) => {
        if (isNettingOff) {
          this.confirmUnreconcileNetOff(moveId, lineIds, modal);
        } else {
          this.confirmUnreconcile(moveId, { move_line_ids: lineIds }, modal);
        }
      });
    }
    modalRef.result
      .then(() => this.closeReconciledItemsModal(modalRef))
      .catch(() => this.closeReconciledItemsModal(modalRef));

    if (this.reconciledItemsRequestMoveId === moveId) return;

    this.loadReconciledItems(moveId);
  }

  private canUnreconcileNetOff(): boolean {
    return this.authService.canManageInvoices() || this.authService.canManageBills();
  }

  private confirmUnreconcileNetOff(
    moveId: number,
    lineIds: number[],
    itemsModal: ReconciledJournalItemsModalComponent,
  ): void {
    if (this.moveId !== moveId || this.journalEntry()?.is_netting_off !== true ||
        !this.canUnreconcileNetOff() || !lineIds.length || itemsModal.isUnreconciling()) return;

    const confirmation = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    confirmation.componentInstance.title = 'Are you sure you want to unreconcile this Netting-off?';
    confirmation.componentInstance.message =
      'Only the selected Netting-off leg allocation(s) will be unreconciled. Other reconciliation allocations will remain intact.';
    confirmation.componentInstance.confirmLabel = 'Unreconcile';
    confirmation.componentInstance.variant = 'destructive';

    itemsModal.isUnreconciling.set(true);
    void confirmation.result.then(
      (confirmed) => {
        if (confirmed && this.moveId === moveId &&
            this.reconciledItemsModalRef?.componentInstance === itemsModal) {
          this.unreconcileJournalItems(moveId, { move_line_ids: lineIds }, itemsModal);
        } else {
          itemsModal.isUnreconciling.set(false);
        }
      },
      () => itemsModal.isUnreconciling.set(false),
    );
  }

  private confirmUnreconcile(
    moveId: number,
    selection: { move_line_ids: number[] } | { partial_reconcile_ids: number[] },
    itemsModal: ReconciledJournalItemsModalComponent,
  ): void {
    const directOnly = 'partial_reconcile_ids' in selection;
    const ids = directOnly ? selection.partial_reconcile_ids : selection.move_line_ids;
    if (this.moveId !== moveId || this.journalEntry()?.is_netting_off || !this.canReconcileJournalEntries() || !ids.length ||
        itemsModal.isUnreconciling()) return;

    const confirmation = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    confirmation.componentInstance.title = directOnly ? 'Unreconcile Selected Items' : 'Unreconcile Reconciliation Group';
    confirmation.componentInstance.message = directOnly
      ? 'Unreconcile the selected items from this journal entry?'
      : 'All journal items in the connected reconciliation group of the selected item(s) will be unreconciled, not only the selected rows.';
    confirmation.componentInstance.confirmLabel = 'Unreconcile';
    confirmation.componentInstance.cancelLabel = 'Cancel';
    confirmation.componentInstance.confirmBtnClass = 'btn-danger';

    itemsModal.isUnreconciling.set(true);
    void confirmation.result.then(
      (confirmed) => {
        if (confirmed && this.moveId === moveId) {
          this.unreconcileJournalItems(moveId, selection, itemsModal);
        } else {
          itemsModal.isUnreconciling.set(false);
        }
      },
      () => itemsModal.isUnreconciling.set(false),
    );
  }

  private unreconcileJournalItems(
    moveId: number,
    selection: { move_line_ids: number[] } | { partial_reconcile_ids: number[] },
    itemsModal: ReconciledJournalItemsModalComponent,
  ): void {
    const isNettingOff = itemsModal.isNettingOff();
    const fallback = isNettingOff
      ? 'Netting-off allocations could not be unreconciled.'
      : 'Journal Items could not be unreconciled.';
    const successMessage = isNettingOff
      ? 'Selected Netting-off allocations unreconciled successfully.'
      : 'Journal Items unreconciled successfully.';
    this.journalService.unreconcileClientJournalEntry(moveId, selection)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          itemsModal.isUnreconciling.set(false);
          if (!isApiSuccess(response)) {
            this.toastService.error(response.message || fallback);
            return;
          }

          this.toastService.success(response.message || successMessage);
          if (this.moveId !== moveId) return;

          const modalRef = this.reconciledItemsModalRef;
          if (modalRef?.componentInstance === itemsModal) {
            modalRef.close();
          }
          this.reconciledItems.set([]);
          if (!isNettingOff) {
            this.loadedCandidateMoveId = null;
            this.reconciliationCandidates.set([]);
          }
          this.loadJournalEntry(moveId);
        },
        error: (error: unknown) => {
          itemsModal.isUnreconciling.set(false);
          this.toastService.error(extractApiErrorMessage(error, fallback));
        },
      });
  }

  private closeReconciledItemsModal(modalRef: NgbModalRef): void {
    if (this.reconciledItemsModalRef !== modalRef) return;
    this.reconciledItemsModalRef = null;
    this.showReconciledItems.set(false);
  }

  private syncReconciledItemsModal(): void {
    const modal = this.reconciledItemsModalRef?.componentInstance as
      | ReconciledJournalItemsModalComponent
      | undefined;
    if (!modal) return;
    modal.items.set(this.reconciledItems());
    modal.isLoading.set(this.isLoadingReconciledItems());
    modal.error.set(this.reconciledItemsError());
  }

  retryReconciledItems(): void {
    const moveId = Number(this.journalEntry()?.journal_entry_id ?? this.moveId);
    if (!Number.isFinite(moveId) || moveId <= 0 || this.isLoadingReconciledItems()) return;
    this.loadReconciledItems(moveId);
  }

  private loadReconciledItems(moveId: number): void {
    this.reconciledItemsError.set(null);
    this.isLoadingReconciledItems.set(true);
    this.syncReconciledItemsModal();
    this.reconciledItemsRequestMoveId = moveId;

    this.journalService
      .getDirectJournalEntryReconciledItems(moveId, this.reconciledItemsModalRef?.componentInstance.directEntryMoveId() === moveId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (this.moveId !== moveId) return;
          this.isLoadingReconciledItems.set(false);
          this.reconciledItemsRequestMoveId = null;
          if (!isApiSuccess(response)) {
            this.reconciledItemsError.set(
              extractApiErrorMessage(response, 'Unable to load reconciled Journal Items.'),
            );
            this.syncReconciledItemsModal();
            return;
          }

          const uniqueItems = new Map<number, ReconciledJournalItem>();
          for (const item of Array.isArray(response.data) ? response.data : []) {
            if (Number.isFinite(Number(item.move_line_id))) {
              uniqueItems.set(Number(item.move_line_id), item);
            }
          }
          this.reconciledItems.set([...uniqueItems.values()]);
          this.syncReconciledItemsModal();
        },
        error: (error: unknown) => {
          if (this.moveId !== moveId) return;
          this.isLoadingReconciledItems.set(false);
          this.reconciledItemsRequestMoveId = null;
          this.reconciledItemsError.set(
            extractApiErrorMessage(error, 'Unable to load reconciled Journal Items.'),
          );
          this.syncReconciledItemsModal();
        },
      });
  }

  retryReconciliationCandidates(): void {
    const moveId = Number(this.journalEntry()?.journal_entry_id ?? this.moveId);
    if (!Number.isFinite(moveId) || moveId <= 0 || this.isLoadingReconciliationCandidates()) return;
    this.loadReconciliationCandidates(moveId);
  }

  private loadReconciliationCandidates(moveId: number): void {
    if (this.moveId !== moveId || !this.canLoadDirectEntryMatches(this.journalEntry()) ||
        this.loadedCandidateMoveId === moveId || this.candidateRequestMoveId === moveId) return;

    this.showReconciliationCandidates.set(true);
    this.reconciliationCandidatesError.set(null);
    this.isLoadingReconciliationCandidates.set(true);
    this.candidateRequestMoveId = moveId;

    this.journalService
      .getClientJournalEntryReconciliationList(moveId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (this.moveId !== moveId) return;
          this.isLoadingReconciliationCandidates.set(false);
          this.candidateRequestMoveId = null;
          if (!isApiSuccess(response)) {
            // The endpoint rejects generated or otherwise ineligible Journal Entries.
            this.showReconciliationCandidates.set(false);
            return;
          }

          const uniqueMatches = new Map<string, ClientJournalEntryReconciliationCandidate>();
          for (const candidate of Array.isArray(response.data) ? response.data : []) {
            const key = `${candidate.move_line_id}:${candidate.selected_move_line_id}`;
            uniqueMatches.set(key, candidate);
          }
          this.reconciliationCandidates.set([...uniqueMatches.values()]);
          this.loadedCandidateMoveId = moveId;
        },
        error: (error: unknown) => {
          if (this.moveId !== moveId) return;
          this.isLoadingReconciliationCandidates.set(false);
          this.candidateRequestMoveId = null;
          this.reconciliationCandidatesError.set(
            extractApiErrorMessage(error, 'Unable to load matching Journal Entries.'),
          );
        },
      });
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

    const modalRef = this.modalService.open(AddEditJournalEntryModalComponent, {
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

  backToReport(): void {
    const path = this.reportType === 'gst' ? '/reporting/gst' : '/reporting/vat';
    void this.router.navigate([path]);
  }

  backToStatementsList(): void {
    const path = this.reportType === 'gst' ? '/reporting/gst-statements' : '/reporting/vat-statements';
    void this.router.navigate([path]);
  }

  backToStatement(): void {
    if (this.statementId) {
      const path = this.reportType === 'gst' ? '/reporting/gst-statement' : '/reporting/vat-statement';
      void this.router.navigate([path, this.statementId]);
    } else if (this.returnUrl) {
      void this.router.navigate([this.returnUrl]);
    } else {
      this.backToStatementsList();
    }
  }

  backToRefunds(): void {
    const id = this.statementId;
    if (!id) {
      this.backToStatementsList();
      return;
    }
    const targetUrl = this.reportType === 'gst' ? `/reporting/gst-statement/${id}/refunds` : `/reporting/vat-statement/${id}/refunds`;
    void this.router.navigate([targetUrl], {
      state: {
        statementId: id,
        statementName: this.statementName,
        reportType: this.reportType,
      },
    });
  }

  backToPayments(): void {
    if (this.returnUrl) {
      void this.router.navigate([this.returnUrl]);
      return;
    }
    if (this.isVendor) {
      void this.router.navigate(['/client-vendor', 'payments']);
    } else {
      void this.router.navigate(['/client-customers', 'payments']);
    }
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
    void this.router.navigate(['/client-accounting/journal-entries']);
  }

  isActionLoading(): boolean {
    return this.isConfirming() || this.isResettingToDraft() ||
      this.reconcilingPaymentId() !== null || this.unreconcilingPaymentId() !== null;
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
    return this.canLoadDirectEntryMatches(this.journalEntry());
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

  private canLoadDirectEntryMatches(entry: JournalEntryDetailData | null): boolean {
    return entry?.is_manual_direct_entry === true && !entry.is_netting_off &&
      this.isConfirmed(entry.journal_entry_status) && !this.paymentId && !this.statementId && !this.isFromPaymentOrigin();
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
