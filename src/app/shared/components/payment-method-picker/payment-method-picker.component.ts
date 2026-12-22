import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../core/services/toast.service';
import { CommonHelperService } from '../../services/common-helper.service';
import {
  PaymentMethodEntryState,
  PaymentMethodOption,
  downloadPaymentProofFile,
  getPaymentMethodIcon,
  isCashPaymentMethod,
  openPaymentProofPreviewModal,
  readPaymentProofFile,
} from '../../utils/payment-proof.util';
import {
  SplitPaymentModalComponent,
  SplitPaymentModalResult,
} from '../split-payment-modal/split-payment-modal.component';

export interface SplitSummaryRow {
  method: PaymentMethodOption;
  amount: number;
  proofBase64: string | null;
  proofFileName: string;
}

@Component({
  selector: 'app-payment-method-picker',
  templateUrl: './payment-method-picker.component.html',
  styleUrl: './payment-method-picker.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentMethodPickerComponent {
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);
  private readonly commonHelper = inject(CommonHelperService);

  private readonly paymentTypesSignal = signal<PaymentMethodOption[]>([]);
  private readonly totalAmountSignal = signal(0);
  private readonly activePaymentIdSignal = signal<number | null>(null);
  private readonly isSplitModeSignal = signal(false);
  private readonly paymentEntriesSignal = signal<Record<number, PaymentMethodEntryState>>({});
  private readonly isLoadingSignal = signal(false);
  private readonly loadFailedSignal = signal(false);
  private readonly disabledSignal = signal(false);

  @Input()
  set paymentTypes(value: PaymentMethodOption[] | null | undefined) {
    const list = (Array.isArray(value) ? value : []).filter(
      (pt) =>
        this.commonHelper.toNumber(pt.id) > 0 &&
        this.commonHelper.toNumber(pt.id) !== -99 &&
        String(pt.name || '').trim().toLowerCase() !== 'split',
    );
    this.paymentTypesSignal.set(list);
  }
  get paymentTypes(): PaymentMethodOption[] {
    return this.paymentTypesSignal();
  }

  @Input()
  set totalAmount(value: number | null | undefined) {
    this.totalAmountSignal.set(this.commonHelper.toNumber(value));
  }
  get totalAmount(): number {
    return this.totalAmountSignal();
  }

  @Input()
  set activePaymentId(value: number | null | undefined) {
    this.activePaymentIdSignal.set(this.commonHelper.toNullableNumber(value));
  }
  get activePaymentId(): number | null {
    return this.activePaymentIdSignal();
  }

  @Input()
  set isSplitMode(value: boolean | null | undefined) {
    this.isSplitModeSignal.set(Boolean(value));
  }
  get isSplitMode(): boolean {
    return this.isSplitModeSignal();
  }

  @Input()
  set paymentEntries(value: Record<number, PaymentMethodEntryState> | null | undefined) {
    this.paymentEntriesSignal.set(value ?? {});
  }
  get paymentEntries(): Record<number, PaymentMethodEntryState> {
    return this.paymentEntriesSignal();
  }

  @Input()
  set isLoading(value: boolean | null | undefined) {
    this.isLoadingSignal.set(Boolean(value));
  }
  get isLoading(): boolean {
    return this.isLoadingSignal();
  }

  @Input()
  set loadFailed(value: boolean | null | undefined) {
    this.loadFailedSignal.set(Boolean(value));
  }
  get loadFailed(): boolean {
    return this.loadFailedSignal();
  }

  @Input()
  set disabled(value: boolean | null | undefined) {
    this.disabledSignal.set(Boolean(value));
  }
  get disabled(): boolean {
    return this.disabledSignal();
  }

  @Input() showCalculatorButton = false;
  @Input() title = 'Payment method';

  @Output() readonly methodSelected = new EventEmitter<PaymentMethodOption>();
  @Output() readonly splitApplied = new EventEmitter<SplitPaymentModalResult>();
  @Output() readonly entriesChange = new EventEmitter<Record<number, PaymentMethodEntryState>>();
  @Output() readonly calculatorClick = new EventEmitter<void>();
  @Output() readonly retryLoad = new EventEmitter<void>();

  readonly paymentTypesList = this.paymentTypesSignal.asReadonly();
  readonly isSplit = this.isSplitModeSignal.asReadonly();
  readonly loadingState = this.isLoadingSignal.asReadonly();
  readonly loadFailedState = this.loadFailedSignal.asReadonly();
  readonly disabledState = this.disabledSignal.asReadonly();

  readonly activeMethod = computed(() => {
    const activeId = this.activePaymentIdSignal();
    if (activeId === null) return null;
    return (
      this.paymentTypesSignal().find((pt) => this.commonHelper.toNumber(pt.id) === activeId) ?? null
    );
  });

  readonly splitRows = computed<SplitSummaryRow[]>(() => {
    if (!this.isSplitModeSignal()) return [];
    const entries = this.paymentEntriesSignal();
    const rows: SplitSummaryRow[] = [];

    for (const pt of this.paymentTypesSignal()) {
      const id = this.commonHelper.toNumber(pt.id);
      const entry = entries[id];
      const amount = this.commonHelper.toNumber(entry?.amount);
      if (amount > 0) {
        rows.push({
          method: pt,
          amount: this.commonHelper.roundAmount(amount),
          proofBase64: entry?.proofBase64 ?? null,
          proofFileName: entry?.proofFileName ?? '',
        });
      }
    }
    return rows;
  });

  readonly splitTotal = computed(() =>
    this.commonHelper.roundAmount(
      this.splitRows().reduce((sum, row) => sum + row.amount, 0),
    ),
  );

  readonly splitExceedsTotal = computed(() => {
    const bill = this.totalAmountSignal();
    return this.isSplitModeSignal() && bill > 0 && this.splitTotal() > bill + 0.009;
  });

  isMethodActive(methodId: number): boolean {
    return !this.isSplitModeSignal() && this.activePaymentIdSignal() === this.commonHelper.toNumber(methodId);
  }

  isCash(pt: PaymentMethodOption | null | undefined): boolean {
    return isCashPaymentMethod(pt);
  }

  getMethodIcon(pt: PaymentMethodOption): string {
    return getPaymentMethodIcon(pt);
  }

  getProof(methodId: number): string | null {
    return this.paymentEntriesSignal()[this.commonHelper.toNumber(methodId)]?.proofBase64 ?? null;
  }

  selectMethod(pt: PaymentMethodOption): void {
    if (this.disabledSignal()) return;
    this.methodSelected.emit(pt);
  }

  openSplitModal(): void {
    if (this.disabledSignal() || this.paymentTypesSignal().length === 0) return;

    const modalRef = this.modalService.open(SplitPaymentModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
      windowClass: 'split-payment-modal-window',
    });

    modalRef.componentInstance.paymentTypes = this.paymentTypesSignal();
    modalRef.componentInstance.totalAmount = this.totalAmountSignal();
    modalRef.componentInstance.initialEntries = this.paymentEntriesSignal();
    modalRef.componentInstance.isSplitActive = this.isSplitModeSignal();

    modalRef.result
      .then((result: SplitPaymentModalResult) => {
        if (result) {
          this.splitApplied.emit(result);
        }
      })
      .catch(() => undefined);
  }

  async onProofSelected(methodId: number, event: Event): Promise<void> {
    const id = this.commonHelper.toNumber(methodId);
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const result = await readPaymentProofFile(file);
    input.value = '';
    if (!result.ok || !result.base64) {
      this.toastService.error(result.error || 'Failed to read payment proof file');
      return;
    }

    this.emitUpdatedProof(id, result.base64, result.fileName ?? '');
    this.toastService.success('Payment proof updated');
  }

  openProofModal(methodId: number): void {
    const id = this.commonHelper.toNumber(methodId);
    const entry = this.paymentEntriesSignal()[id];
    if (!entry?.proofBase64) return;

    openPaymentProofPreviewModal(
      this.modalService,
      entry.proofBase64,
      entry.proofFileName,
      (base64, fileName) => this.emitUpdatedProof(id, base64, fileName),
    );
  }

  downloadProof(methodId: number, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    const id = this.commonHelper.toNumber(methodId);
    const entry = this.paymentEntriesSignal()[id];
    if (!entry?.proofBase64) return;
    downloadPaymentProofFile(entry.proofBase64, entry.proofFileName);
  }

  clearProof(methodId: number, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.emitUpdatedProof(this.commonHelper.toNumber(methodId), null, '');
  }

  private emitUpdatedProof(
    methodId: number,
    proofBase64: string | null,
    proofFileName: string,
  ): void {
    const current = this.paymentEntriesSignal();
    const existing = current[methodId] ?? {
      amount: null,
      historyId: null,
      proofBase64: null,
      proofFileName: '',
    };
    this.entriesChange.emit({
      ...current,
      [methodId]: {
        ...existing,
        proofBase64,
        proofFileName,
      },
    });
  }
}
