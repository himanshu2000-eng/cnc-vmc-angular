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
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../../shared/components/common-dropdown/common-dropdown.component';
import {
  AccountAccountListItem,
  CreateAccountAccountRequest,
  UpdateAccountAccountRequest,
} from '../chart-of-accounts.model';
import { ClientChartOfAccountsService } from '../chart-of-accounts.service';

const NON_TRADE_ACCOUNT_TYPE_NAMES = new Set(['payable', 'receivable']);

@Component({
  selector: 'app-add-edit-client-chart-of-accounts',
  standalone: false,
  templateUrl: './add-edit-chart-of-accounts.component.html',
  styleUrls: ['./add-edit-chart-of-accounts.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditClientChartOfAccountsComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly fb = inject(FormBuilder);
  private readonly accountService = inject(ClientChartOfAccountsService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() account: AccountAccountListItem | null = null;

  readonly isSubmitting = signal(false);
  readonly accountTypeOptions = signal<CommonDropdownOption[]>([]);
  readonly isAccountTypeDropdownLoading = signal(false);
  readonly accountTypeDropdownLoaded = signal(false);
  readonly accountTypeDropdownLoadFailed = signal(false);

  private readonly formRevision = signal(0);
  readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.minLength(1)]],
    name: ['', [Validators.required, Validators.minLength(1)]],
    account_type_id: [null as number | null, [Validators.required, Validators.min(1)]],
    is_non_trade: [false],
  });

  get isEditMode(): boolean {
    return this.account !== null;
  }

  readonly showIsNonTrade = computed(() => {
    this.formRevision();
    this.accountTypeOptions();
    return this.canShowIsNonTrade();
  });

  readonly isUpdateDirty = computed(() => {
    this.formRevision();
    if (!this.account) return false;

    const value = this.form.getRawValue();
    const isNonTrade = this.canShowIsNonTrade() ? !!value.is_non_trade : false;
    const origNonTrade = !!this.account.is_non_trade;

    return (
      value.code.trim() !== (this.account.code || '').trim() ||
      value.name.trim() !== (this.account.name || '').trim() ||
      value.account_type_id !== (this.account.account_type_id ?? null) ||
      isNonTrade !== origNonTrade
    );
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (!this.canShowIsNonTrade() && this.form.controls.is_non_trade.value) {
        this.form.controls.is_non_trade.setValue(false, { emitEvent: false });
      }
      this.formRevision.update((revision) => revision + 1);
    });
  }

  ngOnInit(): void {
    if (!this.account) return;

    this.form.patchValue({
      code: this.account.code || '',
      name: this.account.name || '',
      account_type_id: this.account.account_type_id ?? null,
      is_non_trade: !!this.account.is_non_trade,
    });
    this.formRevision.update((revision) => revision + 1);

    if (this.account.account_type_id) {
      this.loadAccountTypeDropdown();
    }

    this.loadFormDetails(this.account.id);
  }

  ensureAccountTypeOptions(): void {
    if (!this.accountTypeDropdownLoaded() && !this.isAccountTypeDropdownLoading()) {
      this.loadAccountTypeDropdown();
    }
  }

  close(): void {
    if (!this.isSubmitting()) {
      this.activeModal.dismiss();
    }
  }

  loadAccountTypeDropdown(): void {
    if (this.isAccountTypeDropdownLoading()) return;

    this.isAccountTypeDropdownLoading.set(true);
    this.accountTypeDropdownLoadFailed.set(false);

    this.accountService
      .getAccountTypeDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isAccountTypeDropdownLoading.set(false);
          if (!response.status) {
            this.accountTypeDropdownLoadFailed.set(true);
            this.toastService.error(response.message?.trim() || 'Failed to load account types');
            return;
          }

          const rawList = Array.isArray(response.data) ? response.data : [];
          this.accountTypeOptions.set(
            rawList.map((item) => ({
              id: item.id,
              name: item.name,
              value: item.id,
            })),
          );
          this.accountTypeDropdownLoaded.set(true);
          if (!this.canShowIsNonTrade() && this.form.controls.is_non_trade.value) {
            this.form.controls.is_non_trade.setValue(false, { emitEvent: false });
          }
          this.formRevision.update((revision) => revision + 1);
        },
        error: (error: Error) => {
          this.isAccountTypeDropdownLoading.set(false);
          this.accountTypeDropdownLoadFailed.set(true);
          this.toastService.error(error.message?.trim() || 'Failed to load account types');
        },
      });
  }

  submit(): void {
    if (this.isSubmitting()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const code = value.code.trim();
    const name = value.name.trim();
    const accountTypeId = Number(value.account_type_id);
    const showNonTrade = this.canShowIsNonTrade();
    const isNonTrade = showNonTrade ? !!value.is_non_trade : false;

    if (this.account) {
      const payload: UpdateAccountAccountRequest = {
        id: this.account.id,
      };

      const origCode = (this.account.code || '').trim();
      if (code !== origCode) {
        payload.code = code;
      }

      const origName = (this.account.name || '').trim();
      if (name !== origName) {
        payload.name = name;
      }

      const origAccountTypeId = Number(this.account.account_type_id);
      if (accountTypeId !== origAccountTypeId) {
        payload.account_type_id = accountTypeId;
      }

      const origNonTrade = !!this.account.is_non_trade;
      if (isNonTrade !== origNonTrade) {
        payload.is_non_trade = isNonTrade;
      }

      const modifiedKeys = Object.keys(payload).filter((k) => k !== 'id');
      if (modifiedKeys.length === 0) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.isSubmitting.set(true);
      this.accountService
        .updateAccount(payload)
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (response) => {
            this.isSubmitting.set(false);

            if (!response.status) {
              this.toastService.error(response.message?.trim() || 'Failed to save account');
              return;
            }

            this.toastService.success(
              response.message?.trim() || 'Account updated successfully',
            );
            this.activeModal.close(true);
          },
          error: (error: Error) => {
            this.isSubmitting.set(false);
            this.toastService.error(error.message?.trim() || 'Failed to save account');
          },
        });
      return;
    }

    const createPayload: CreateAccountAccountRequest = {
      code,
      name,
      account_type_id: accountTypeId,
    };
    if (showNonTrade) {
      createPayload.is_non_trade = isNonTrade;
    }

    this.isSubmitting.set(true);
    this.accountService
      .createAccount(createPayload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSubmitting.set(false);

          if (!response.status) {
            this.toastService.error(response.message?.trim() || 'Failed to save account');
            return;
          }

          this.toastService.success(
            response.message?.trim() || 'Account created successfully',
          );
          this.activeModal.close(true);
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to save account');
        },
      });
  }

  private canShowIsNonTrade(): boolean {
    const accountTypeId = Number(this.form.controls.account_type_id.value);
    if (!Number.isFinite(accountTypeId) || accountTypeId <= 0) return false;

    const selected = this.accountTypeOptions().find(
      (option) => Number(option.id) === accountTypeId,
    );
    const selectedName = (selected?.name || this.account?.account_type_name || '')
      .trim()
      .toLowerCase();
    return NON_TRADE_ACCOUNT_TYPE_NAMES.has(selectedName);
  }

  private loadFormDetails(recordId: number): void {
    this.accountService
      .getAccountForm(recordId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (!response || !response.status || !response.data) return;

          const raw = response.data;
          const patch: {
            code?: string;
            name?: string;
            account_type_id?: number | null;
            is_non_trade?: boolean;
          } = {};

          if (typeof raw.code === 'string') patch.code = raw.code;
          if (typeof raw.name === 'string') patch.name = raw.name;
          if (raw.account_type_id !== undefined && raw.account_type_id !== null) {
            patch.account_type_id = Number(raw.account_type_id);
          }
          if (raw.is_non_trade !== undefined && raw.is_non_trade !== null) {
            patch.is_non_trade = !!raw.is_non_trade;
          }

          if (Object.keys(patch).length === 0) return;

          this.form.patchValue(patch);
          this.formRevision.update((revision) => revision + 1);

          if (this.account) {
            this.account = {
              ...this.account,
              ...patch,
              account_type_name:
                typeof raw.account_type_name === 'string'
                  ? raw.account_type_name
                  : this.account.account_type_name,
              is_non_trade:
                raw.is_non_trade !== undefined && raw.is_non_trade !== null
                  ? !!raw.is_non_trade
                  : this.account.is_non_trade,
            };
          }
        },
        error: () => {},
      });
  }
}
