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
import { ToastService } from '../../../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../../../shared/components/common-dropdown/common-dropdown.component';
import { InitialAccount } from '../../../initial-data-template.model';
import { InitialDataTemplateService } from '../../../initial-data-template.service';
import { InitialDataTemplateStore } from '../../../initial-data-template.store';

@Component({
  selector: 'app-add-edit-initial-chart-of-accounts-modal',
  templateUrl: './add-edit-initial-chart-of-accounts-modal.component.html',
  styleUrls: ['./add-edit-initial-chart-of-accounts-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditInitialChartOfAccountsModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly templateService = inject(InitialDataTemplateService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() account: InitialAccount | null = null;

  readonly isSubmitting = signal(false);
  readonly accountTypeOptions = signal<CommonDropdownOption[]>([]);
  readonly isAccountTypeDropdownLoading = signal(false);
  readonly accountTypeDropdownLoaded = signal(false);
  readonly accountTypeDropdownLoadFailed = signal(false);

  private readonly formRevision = signal(0);
  readonly form = this.formBuilder.nonNullable.group({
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

    this.templateService
      .getAccountTypeDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isAccountTypeDropdownLoading.set(false);
          if (!response?.status) {
            this.accountTypeDropdownLoadFailed.set(true);
            this.toastService.error(response?.message?.trim() || 'Failed to load account types');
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
          this.toastService.error(error?.message?.trim() || 'Failed to load account types');
        },
      });
  }

  submit(event?: Event): void {
    event?.preventDefault();
    if (this.isSubmitting()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const code = value.code.trim();
    const name = value.name.trim();
    const accountTypeId = Number(value.account_type_id);

    if (this.isEditMode && !this.isUpdateDirty()) return;

    const selectedOption = this.accountTypeOptions().find(
      (opt) => Number(opt.value) === accountTypeId || Number(opt.id) === accountTypeId,
    );
    const accountTypeName = selectedOption?.name || this.account?.account_type_name || '';

    this.isSubmitting.set(true);
    this.templateStore.saveAccount({
      id: this.account?.id ?? null,
      code,
      name,
      account_type_id: accountTypeId,
      account_type_name: accountTypeName,
      industry_id: this.account?.industry_id ?? null,
    });
    this.isSubmitting.set(false);
    this.toastService.success(
      this.isEditMode ? 'Account updated successfully' : 'Account created successfully',
    );
    this.activeModal.close(true);
  }
}
