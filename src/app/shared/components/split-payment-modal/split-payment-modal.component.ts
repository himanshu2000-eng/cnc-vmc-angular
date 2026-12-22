import {
  ChangeDetectionStrategy,
  Component,
  Input,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NgbActiveModal, NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../core/services/toast.service';
import { CommonHelperService } from '../../services/common-helper.service';
import {
  PaymentMethodEntryState,
  PaymentMethodOption,
  getPaymentMethodIcon,
  isCashPaymentMethod,
  openPaymentProofPreviewModal,
  readPaymentProofFile,
} from '../../utils/payment-proof.util';

export interface SplitPaymentModalResult {
  entries: Record<number, PaymentMethodEntryState>;
  totalPaid: number;
}

@Component({
  selector: 'app-split-payment-modal',
  templateUrl: './split-payment-modal.component.html',
  styleUrl: './split-payment-modal.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SplitPaymentModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() paymentTypes: PaymentMethodOption[] = [];
  @Input() totalAmount = 0;
  @Input() initialEntries: Record<number, PaymentMethodEntryState> = {};
  @Input() isSplitActive = false;

  readonly entries = signal<Record<number, PaymentMethodEntryState>>({});
  readonly displayAmounts = signal<Record<number, string>>({});

  readonly totalPaid = computed(() => {
    const map = this.entries();
    const sum = this.paymentTypes.reduce((acc, pt) => {
      const amt = this.commonHelper.toNumber(map[this.toId(pt.id)]?.amount);
      return amt > 0 ? acc + amt : acc;
    }, 0);
    return this.commonHelper.roundAmount(sum);
  });

  readonly remainingAmount = computed(() => {
    const bill = this.commonHelper.toNumber(this.totalAmount);
    if (bill <= 0) return 0;
    return Math.max(0, this.commonHelper.roundAmount(bill - this.totalPaid()));
  });

  readonly exceedsTotal = computed(() => {
    const bill = this.commonHelper.toNumber(this.totalAmount);
    return bill > 0 && this.totalPaid() > bill + 0.009;
  });

  readonly excessAmount = computed(() => {
    const bill = this.commonHelper.toNumber(this.totalAmount);
    if (bill <= 0) return 0;
    return Math.max(0, this.commonHelper.roundAmount(this.totalPaid() - bill));
  });

  ngOnInit(): void {
    const nextEntries: Record<number, PaymentMethodEntryState> = {};
    const nextDisplay: Record<number, string> = {};

    for (const pt of this.paymentTypes) {
      const id = this.toId(pt.id);
      const initial = this.initialEntries?.[id];
      const existingAmt = this.isSplitActive ? this.commonHelper.toNullableNumber(initial?.amount) : null;
      const validAmt = existingAmt !== null && existingAmt > 0 ? this.commonHelper.roundAmount(existingAmt) : null;

      nextEntries[id] = {
        amount: validAmt,
        historyId: initial?.historyId ?? null,
        proofBase64: this.isSplitActive ? (initial?.proofBase64 ?? null) : null,
        proofFileName: this.isSplitActive ? (initial?.proofFileName ?? '') : '',
      };
      nextDisplay[id] = validAmt !== null ? this.formatInputNumber(validAmt) : '';
    }

    this.entries.set(nextEntries);
    this.displayAmounts.set(nextDisplay);
  }

  isCashMethod(pt: PaymentMethodOption): boolean {
    return isCashPaymentMethod(pt);
  }

  getMethodIcon(pt: PaymentMethodOption): string {
    return getPaymentMethodIcon(pt);
  }

  getDisplayAmount(methodId: number): string {
    return this.displayAmounts()[this.toId(methodId)] ?? '';
  }

  getProof(methodId: number): string | null {
    return this.entries()[this.toId(methodId)]?.proofBase64 ?? null;
  }

  canFillRemaining(methodId: number): boolean {
    const bill = this.commonHelper.toNumber(this.totalAmount);
    if (bill <= 0) return false;
    return this.remainingForMethod(this.toId(methodId)) > 0.009;
  }

  onAmountInput(methodId: number, rawValue: string, inputEl: HTMLInputElement): void {
    const id = this.toId(methodId);
    const trimmed = String(rawValue ?? '').trim();

    if (!trimmed) {
      this.setMethodAmount(id, null, '');
      return;
    }

    let parsed = Math.max(0, parseFloat(trimmed) || 0);
    const bill = this.commonHelper.toNumber(this.totalAmount);

    if (bill > 0) {
      const maxAllowed = this.remainingForMethod(id);
      if (parsed > maxAllowed) {
        parsed = maxAllowed;
        const clampedText = parsed > 0 ? this.formatInputNumber(parsed) : '';
        inputEl.value = clampedText;
        this.setMethodAmount(id, parsed > 0 ? this.commonHelper.roundAmount(parsed) : null, clampedText);
        return;
      }
    }

    const cleanAmount = parsed > 0 ? this.commonHelper.roundAmount(parsed) : null;
    this.setMethodAmount(id, cleanAmount, rawValue);
  }

  fillRemaining(methodId: number): void {
    const id = this.toId(methodId);
    const remaining = this.remainingForMethod(id);
    if (remaining <= 0) return;

    this.setMethodAmount(id, remaining, this.formatInputNumber(remaining));
  }

  async onProofSelected(methodId: number, event: Event): Promise<void> {
    const id = this.toId(methodId);
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const result = await readPaymentProofFile(file);
    input.value = '';
    if (!result.ok || !result.base64) {
      this.toastService.error(result.error || 'Failed to read payment proof file');
      return;
    }

    this.updateProof(id, result.base64, result.fileName ?? '');
    this.toastService.success('Payment proof updated');
  }

  openProofModal(methodId: number): void {
    const id = this.toId(methodId);
    const entry = this.entries()[id];
    if (!entry?.proofBase64) return;

    openPaymentProofPreviewModal(
      this.modalService,
      entry.proofBase64,
      entry.proofFileName,
      (base64, fileName) => this.updateProof(id, base64, fileName),
    );
  }

  clearProof(methodId: number, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.updateProof(this.toId(methodId), null, '');
  }

  onDone(): void {
    if (this.exceedsTotal()) return;
    const result: SplitPaymentModalResult = {
      entries: this.entries(),
      totalPaid: this.totalPaid(),
    };
    this.activeModal.close(result);
  }

  onDismiss(): void {
    this.activeModal.dismiss();
  }

  private remainingForMethod(methodId: number): number {
    const bill = this.commonHelper.toNumber(this.totalAmount);
    if (bill <= 0) return 0;

    const map = this.entries();
    const otherSum = this.paymentTypes.reduce((acc, pt) => {
      const id = this.toId(pt.id);
      if (id === methodId) return acc;
      const amt = this.commonHelper.toNumber(map[id]?.amount);
      return amt > 0 ? acc + amt : acc;
    }, 0);

    return Math.max(0, this.commonHelper.roundAmount(bill - otherSum));
  }

  private setMethodAmount(methodId: number, amount: number | null, displayValue: string): void {
    this.entries.update((map) => ({
      ...map,
      [methodId]: {
        amount,
        historyId: map[methodId]?.historyId ?? null,
        proofBase64: map[methodId]?.proofBase64 ?? null,
        proofFileName: map[methodId]?.proofFileName ?? '',
      },
    }));
    this.displayAmounts.update((map) => ({
      ...map,
      [methodId]: displayValue,
    }));
  }

  private updateProof(methodId: number, proofBase64: string | null, proofFileName: string): void {
    this.entries.update((map) => ({
      ...map,
      [methodId]: {
        amount: map[methodId]?.amount ?? null,
        historyId: map[methodId]?.historyId ?? null,
        proofBase64,
        proofFileName,
      },
    }));
  }

  private formatInputNumber(value: number): string {
    return value % 1 === 0 ? String(value) : value.toFixed(2);
  }

  private toId(value: number | string): number {
    return this.commonHelper.toNumber(value);
  }
}
