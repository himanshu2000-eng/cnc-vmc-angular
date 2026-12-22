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
import { ToastService } from '../../../../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../../../../shared/components/common-dropdown/common-dropdown.component';
import {
  CreateTemplateAccountPayload,
  TemplateAccountListItem,
  UpdateTemplateAccountPayload,
} from '../chart-of-accounts-tab.model';
import { DataTemplateChartOfAccountsService } from '../chart-of-accounts-tab.service';

@Component({
  selector: 'app-add-edit-template-chart-of-accounts-modal',
  templateUrl: './add-edit-chart-of-accounts-modal.component.html',
  styleUrls: ['./add-edit-chart-of-accounts-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditTemplateChartOfAccountsModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly fb = inject(FormBuilder);
  private readonly accountService = inject(DataTemplateChartOfAccountsService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() account: TemplateAccountListItem | null = null;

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
  });

  get isEditMode(): boolean {
    return this.account !== null;
  }

  readonly isUpdateDirty = computed(() => {
    this.formRevision();
    if (!this.account) return false;

    const value = this.form.getRawValue();
    return (
      value.code.trim() !== this.account.code.trim() ||
      value.name.trim() !== this.account.name.trim() ||
      value.account_type_id !== this.account.account_type_id
    );
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.formRevision.update((revision) => revision + 1);
    });
  }

  ngOnInit(): void {
    this.loadAccountTypeDropdown();

    if (!this.account) return;

    this.form.patchValue({
      code: this.account.code,
      name: this.account.name,
      account_type_id: this.account.account_type_id,
    });
    this.formRevision.update((revision) => revision + 1);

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

    if (this.account) {
      const payload: UpdateTemplateAccountPayload = {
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
              response.message?.trim() || 'Account template updated successfully',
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

    this.isSubmitting.set(true);
    this.accountService
      .createAccount({
        code,
        name,
        account_type_id: accountTypeId,
      } satisfies CreateTemplateAccountPayload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSubmitting.set(false);

          if (!response.status) {
            this.toastService.error(response.message?.trim() || 'Failed to save account');
            return;
          }

          this.toastService.success(
            response.message?.trim() || 'Account template created successfully',
          );
          this.activeModal.close(true);
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to save account');
        },
      });
  }

  private loadFormDetails(recordId: number): void {
    this.accountService
      .getAccountForm(recordId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (!response?.status || !response.data) return;

          const data = response.data;
          this.form.patchValue({
            code: data.code,
            name: data.name,
            account_type_id: data.account_type_id,
          });
          this.formRevision.update((revision) => revision + 1);

          if (this.account) {
            this.account = {
              ...this.account,
              ...data,
            };
          }
        },
      });
  }
}
