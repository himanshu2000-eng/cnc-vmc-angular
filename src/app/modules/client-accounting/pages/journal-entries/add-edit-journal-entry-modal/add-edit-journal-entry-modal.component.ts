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
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../../../../core/services/auth.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { isApiSuccess, extractApiErrorMessage } from '../../../../../core/utils/api-error.util';
import { CommonDropdownOption } from '../../../../../shared/components/common-dropdown/common-dropdown.component';
import { CommonHelperService } from '../../../../../shared/services/common-helper.service';
import { toDateInputValue } from '../../../../../shared/utils/date.util';
import {
  AccountDropdownItem,
  CreateJournalEntryLine,
  CreateJournalEntryRequest,
  JournalEntryDetailData,
  PartnerDropdownItem,
  UpdateJournalEntryRequest,
} from '../journal-entries.model';
import { ClientJournalEntriesService } from '../journal-entries.service';

@Component({
  selector: 'app-add-edit-journal-entry-modal',
  standalone: false,
  templateUrl: './add-edit-journal-entry-modal.component.html',
  styleUrl: './add-edit-journal-entry-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditJournalEntryModalComponent implements OnInit {
  @Input() moveId: number | null = null;
  @Input() initialData: JournalEntryDetailData | null = null;

  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly journalService = inject(ClientJournalEntriesService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isSubmitting = signal(false);
  readonly isLoadingOptions = signal(false);
  readonly isLineDropdownOpen = signal(false);
  readonly accounts = signal<AccountDropdownItem[]>([]);
  readonly partners = signal<PartnerDropdownItem[]>([]);

  readonly totalDebit = signal(0);
  readonly totalCredit = signal(0);

  isEditMode(): boolean {
    return !!this.moveId && Number(this.moveId) > 0;
  }

  readonly isBalanced = computed(() => {
    const d = this.totalDebit();
    const c = this.totalCredit();
    return d > 0 && Math.abs(d - c) < 0.001;
  });

  readonly difference = computed(() => {
    return Math.abs(this.totalDebit() - this.totalCredit());
  });

  readonly form = this.formBuilder.group({
    move_date: [toDateInputValue(new Date()), [Validators.required]],
    lines: this.formBuilder.array([]),
  });

  get lines(): FormArray {
    return this.form.controls.lines as FormArray;
  }

  readonly accountOptions = computed<CommonDropdownOption[]>(() =>
    this.accounts().map((acc) => ({
      id: acc.id,
      name: acc.code ? `${acc.code} - ${acc.name}` : acc.name,
      subtitle: acc.account_type_name,
    })),
  );

  readonly partnerOptions = computed<CommonDropdownOption[]>(() => [
    { id: 0, name: 'None (No Partner)' },
    ...this.partners().map((p) => ({
      id: p.id,
      name: p.name || p.partner_name || p.mobile_user_name || `Partner #${p.id}`,
    })),
  ]);

  ngOnInit(): void {
    if (this.moveId && this.initialData) {
      this.populateFromInitialData(this.initialData);
    } else if (this.lines.length === 0) {
      this.addLine();
      this.addLine();
    }
    this.loadDropdowns();
  }

  createLine(
    id: number | null = null,
    accountId: number | null = null,
    partnerId: number | null = null,
    name = '',
    debit = 0,
    credit = 0,
  ): FormGroup {
    return this.formBuilder.group({
      id: [id],
      account_id: [accountId, [Validators.required, Validators.min(1)]],
      mobile_user_id: [partnerId],
      name: [name],
      debit: [debit, [Validators.required, Validators.min(0)]],
      credit: [credit, [Validators.required, Validators.min(0)]],
    });
  }

  addLine(): void {
    this.lines.push(this.createLine());
    this.updateTotals();
  }

  removeLine(index: number): void {
    if (this.lines.length <= 2) {
      this.toastService.error('A journal entry requires at least 2 lines.');
      return;
    }
    this.lines.removeAt(index);
    this.updateTotals();
  }

  onDebitChange(lineIndex: number, value: unknown): void {
    const num = this.commonHelper.toNumber(value);
    const line = this.lines.at(lineIndex);
    if (!line) return;
    line.patchValue({ debit: num }, { emitEvent: false });
    if (num > 0) {
      line.patchValue({ credit: 0 }, { emitEvent: false });
    }
    this.updateTotals();
  }

  onCreditChange(lineIndex: number, value: unknown): void {
    const num = this.commonHelper.toNumber(value);
    const line = this.lines.at(lineIndex);
    if (!line) return;
    line.patchValue({ credit: num }, { emitEvent: false });
    if (num > 0) {
      line.patchValue({ debit: 0 }, { emitEvent: false });
    }
    this.updateTotals();
  }

  updateTotals(): void {
    let debitSum = 0;
    let creditSum = 0;
    for (const control of this.lines.controls) {
      debitSum += this.commonHelper.toNumber(control.get('debit')?.value);
      creditSum += this.commonHelper.toNumber(control.get('credit')?.value);
    }
    this.totalDebit.set(Math.round(debitSum * 100) / 100);
    this.totalCredit.set(Math.round(creditSum * 100) / 100);
  }

  getAccountLabel(lineIndex: number): string {
    const id = this.lines.at(lineIndex)?.get('account_id')?.value;
    if (!id) return '';
    const opt = this.accountOptions().find((o) => Number(o.id) === Number(id));
    return opt?.name ?? '';
  }

  getPartnerLabel(lineIndex: number): string {
    const id = this.lines.at(lineIndex)?.get('mobile_user_id')?.value;
    if (!id) return '';
    const opt = this.partnerOptions().find((o) => Number(o.id) === Number(id));
    return opt?.name ?? '';
  }

  onLineDropdownOpenStateChange(isOpen: boolean): void {
    this.isLineDropdownOpen.set(isOpen);
  }

  onAccountSelected(lineIndex: number, value: unknown): void {
    const line = this.lines.at(lineIndex);
    if (!line) return;
    line.patchValue({ account_id: value ? Number(value) : null });
  }

  onPartnerSelected(lineIndex: number, value: unknown): void {
    const line = this.lines.at(lineIndex);
    if (!line) return;
    const partnerId = value && Number(value) > 0 ? Number(value) : null;
    line.patchValue({ mobile_user_id: partnerId });
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount);
  }

  close(saved = false): void {
    this.activeModal.close(saved);
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toastService.error('Please fill in all required fields.');
      return;
    }

    if (this.lines.length < 2) {
      this.toastService.error('A journal entry requires at least 2 lines.');
      return;
    }

    if (!this.isBalanced()) {
      this.toastService.error('Total Debit must equal Total Credit before saving.');
      return;
    }

    for (let i = 0; i < this.lines.length; i++) {
      const line = this.lines.at(i);
      const accountId = Number(line.get('account_id')?.value);
      const debit = this.commonHelper.toNumber(line.get('debit')?.value);
      const credit = this.commonHelper.toNumber(line.get('credit')?.value);
      if (!accountId) {
        this.toastService.error(`Please select an account for line #${i + 1}.`);
        return;
      }
      if (debit <= 0 && credit <= 0) {
        this.toastService.error(`Line #${i + 1} must have either a Debit or Credit amount.`);
        return;
      }
    }

    const formVal = this.form.getRawValue();
    const linesPayload: CreateJournalEntryLine[] = (formVal.lines ?? []).map((line: any) => ({
      ...(line.id ? { id: Number(line.id) } : {}),
      account_id: Number(line.account_id),
      mobile_user_id:
        line.mobile_user_id && Number(line.mobile_user_id) > 0
          ? Number(line.mobile_user_id)
          : null,
      name: line.name ? String(line.name).trim() : '',
      debit: this.commonHelper.toNumber(line.debit),
      credit: this.commonHelper.toNumber(line.credit),
    }));

    this.isSubmitting.set(true);

    if (this.isEditMode() && this.moveId) {
      const payload: UpdateJournalEntryRequest = {
        move_id: this.moveId,
        move_date: formVal.move_date!,
        lines: linesPayload,
      };

      this.journalService
        .updateJournalEntry(payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (response) => {
            this.isSubmitting.set(false);
            if (!isApiSuccess(response)) {
              this.toastService.error(
                extractApiErrorMessage(response, 'Failed to update journal entry'),
              );
              return;
            }
            this.toastService.success(response.message || 'Journal entry updated successfully');
            this.close(true);
          },
          error: (error: Error) => {
            this.isSubmitting.set(false);
            this.toastService.error(error.message || 'Failed to update journal entry');
          },
        });
    } else {
      const payload: CreateJournalEntryRequest = {
        move_date: formVal.move_date!,
        lines: linesPayload,
      };

      this.journalService
        .createJournalEntry(payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (response) => {
            this.isSubmitting.set(false);
            if (!isApiSuccess(response)) {
              this.toastService.error(
                extractApiErrorMessage(response, 'Failed to create journal entry'),
              );
              return;
            }
            this.toastService.success(response.message || 'Journal entry created successfully');
            this.close(true);
          },
          error: (error: Error) => {
            this.isSubmitting.set(false);
            this.toastService.error(error.message || 'Failed to create journal entry');
          },
        });
    }
  }

  private populateFromInitialData(data: JournalEntryDetailData): void {
    if (data.journal_entry_date) {
      this.form.patchValue({
        move_date: toDateInputValue(data.journal_entry_date),
      });
    }

    this.lines.clear();
    const items = data.journal_items ?? [];
    if (items.length > 0) {
      for (const item of items) {
        this.lines.push(
          this.createLine(
            item.id ?? null,
            item.account_id ?? null,
            item.mobile_user_id ?? null,
            item.description || item.name || '',
            this.commonHelper.toNumber(item.debit),
            this.commonHelper.toNumber(item.credit),
          ),
        );
      }
    } else {
      this.lines.push(this.createLine());
      this.lines.push(this.createLine());
    }
    this.updateTotals();
  }

  private loadDropdowns(): void {
    this.isLoadingOptions.set(true);
    const industryId = Number(this.authService.currentUser()?.accessRights?.industry_id);
    const industryIds = Number.isSafeInteger(industryId) && industryId > 0 ? [industryId] : [];
    forkJoin({
      accounts: this.journalService.getAccountDropdown(),
      partners: this.journalService.getPartnersDropdown({ industry_ids: industryIds }),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isLoadingOptions.set(false);
          if (Array.isArray(res.accounts?.data)) {
            this.accounts.set(res.accounts.data);
          }
          if (Array.isArray(res.partners?.data)) {
            this.partners.set(res.partners.data);
          }
        },
        error: () => {
          this.isLoadingOptions.set(false);
        },
      });
  }
}
