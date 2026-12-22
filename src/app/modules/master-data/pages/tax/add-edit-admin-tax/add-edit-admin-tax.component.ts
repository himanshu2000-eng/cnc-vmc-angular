import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../../../core/services/toast.service';
import { IdName } from '../../../../../core/models/common.model';
import { CommonDropdownOption } from '../../../../../shared/components/common-dropdown/common-dropdown.component';
import { AdminAccountDropdownItem, CreateTaxPayload, TaxListItem, UpdateTaxPayload } from '../tax.model';
import { TaxService } from '../tax.service';

@Component({
  selector: 'app-add-edit-admin-tax',
  templateUrl: './add-edit-admin-tax.component.html',
  styleUrls: ['./add-edit-admin-tax.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditAdminTaxComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly fb = inject(FormBuilder);
  private readonly taxService = inject(TaxService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() tax: TaxListItem | null = null;

  readonly isSubmitting = signal(false);
  readonly taxTypeOptions = signal<IdName[]>([]);
  readonly isTaxTypeDropdownLoading = signal(false);
  readonly taxTypeDropdownLoaded = signal(false);
  readonly taxTypeDropdownLoadFailed = signal(false);

  readonly isAccountsLoading = signal(false);
  readonly accountsLoadFailed = signal(false);
  readonly accountsLoaded = signal(false);
  private readonly accounts = signal<AdminAccountDropdownItem[]>([]);
  private isAccountsInFlight = false;

  private readonly formRevision = signal(0);
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    percentage: [null as number | null, [Validators.min(0)]],
    type_id: [null as number | null, [Validators.required, Validators.min(1)]],
    is_active: [true],
    is_vat: [false],
    account_id: [null as number | null],
  });

  readonly accountOptions = computed<CommonDropdownOption[]>(() =>
    this.accounts().map((acc) => ({
      id: acc.id,
      name: `${acc.code} - ${acc.name}`,
    })),
  );

  readonly selectedAccountLabel = computed(() => {
    const accountId = this.form.controls.account_id.value;
    if (!accountId) return '';
    const match = this.accounts().find((a) => Number(a.id) === Number(accountId));
    if (match) {
      return `${match.code} - ${match.name}`;
    }
    if (this.tax?.account_id && Number(this.tax.account_id) === Number(accountId)) {
      return this.tax.account_code
        ? `${this.tax.account_code} - ${this.tax.account_name}`
        : (this.tax.account_name || '');
    }
    return '';
  });

  readonly selectedTaxTypeLabel = computed(() => {
    const typeId = this.form.controls.type_id.value;
    if (!typeId) return '';
    const match = this.taxTypeOptions().find((t) => Number(t.id) === Number(typeId));
    return match?.name || this.tax?.type_name || '';
  });

  readonly isActive = computed(() => {
    this.formRevision();
    return this.form.controls.is_active.value !== false;
  });

  readonly isVat = computed(() => {
    this.formRevision();
    return this.form.controls.is_vat.value === true;
  });

  get isEditMode(): boolean {
    return this.tax !== null;
  }

  readonly isUpdateDirty = computed(() => {
    this.formRevision();
    if (!this.tax) return false;

    const value = this.form.getRawValue();
    const currentPercentage = Number(value.percentage || 0);
    const initialPercentage = Number(this.tax.percentage || 0);
    const currentAccountId = value.account_id ? Number(value.account_id) : null;
    const initialAccountId = this.tax.account_id ? Number(this.tax.account_id) : null;

    return (
      value.name.trim() !== this.tax.name.trim() ||
      currentPercentage !== initialPercentage ||
      value.type_id !== (this.tax.type_id ?? null) ||
      value.is_active !== (this.tax.is_active !== false) ||
      value.is_vat !== (this.tax.is_vat === true) ||
      currentAccountId !== initialAccountId
    );
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.formRevision.update((revision) => revision + 1);
    });
  }

  ngOnInit(): void {
    this.loadAccounts();

    if (!this.tax) return;

    this.form.patchValue({
      name: this.tax.name,
      percentage: this.tax.percentage !== undefined && this.tax.percentage !== null ? Number(this.tax.percentage) : null,
      type_id: this.tax.type_id ?? null,
      is_active: this.tax.is_active !== false,
      is_vat: this.tax.is_vat === true,
      account_id: this.tax.account_id ? Number(this.tax.account_id) : null,
    });
    this.formRevision.update((revision) => revision + 1);

    if (this.tax.type_id) {
      this.loadTaxTypeDropdown();
    }
  }

  ensureTaxTypeOptions(): void {
    if (!this.taxTypeDropdownLoaded() && !this.isTaxTypeDropdownLoading()) {
      this.loadTaxTypeDropdown();
    }
  }

  toggleAccountMenu(): void {
    if (!this.accountsLoaded() && !this.isAccountsLoading()) {
      this.loadAccounts();
    }
  }

  retryLoadAccounts(): void {
    this.loadAccounts();
  }

  loadAccounts(): void {
    if (this.isAccountsInFlight) return;
    this.isAccountsInFlight = true;
    this.isAccountsLoading.set(true);
    this.accountsLoadFailed.set(false);

    this.taxService
      .getAccountDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isAccountsInFlight = false;
          this.isAccountsLoading.set(false);
          if (response.status === false) {
            this.accountsLoadFailed.set(true);
            this.toastService.error(response.message?.trim() || 'Failed to load accounts');
            return;
          }

          const rows = Array.isArray(response.data) ? response.data : [];
          this.accounts.set(
            rows
              .map((a) => ({ ...a, id: Number(a.id) }))
              .filter((a) => a.id > 0 && Boolean(a.name)),
          );
          this.accountsLoaded.set(true);
        },
        error: (error: Error) => {
          this.isAccountsInFlight = false;
          this.isAccountsLoading.set(false);
          this.accountsLoadFailed.set(true);
          this.toastService.error(error.message?.trim() || 'Failed to load accounts');
        },
      });
  }

  close(): void {
    if (!this.isSubmitting()) {
      this.activeModal.dismiss();
    }
  }

  toggleActiveStatus(): void {
    this.form.controls.is_active.setValue(!this.form.controls.is_active.value);
    this.form.controls.is_active.markAsDirty();
  }

  toggleVat(): void {
    this.form.controls.is_vat.setValue(!this.form.controls.is_vat.value);
    this.form.controls.is_vat.markAsDirty();
  }

  loadTaxTypeDropdown(): void {
    if (this.isTaxTypeDropdownLoading()) return;

    this.isTaxTypeDropdownLoading.set(true);
    this.taxTypeDropdownLoadFailed.set(false);

    this.taxService
      .getTaxTypeDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isTaxTypeDropdownLoading.set(false);
          if (!response.status) {
            this.taxTypeDropdownLoadFailed.set(true);
            this.toastService.error(response.message?.trim() || 'Failed to load tax types');
            return;
          }

          this.taxTypeOptions.set(Array.isArray(response.data) ? response.data : []);
          this.taxTypeDropdownLoaded.set(true);
        },
        error: (error: Error) => {
          this.isTaxTypeDropdownLoading.set(false);
          this.taxTypeDropdownLoadFailed.set(true);
          this.toastService.error(error.message?.trim() || 'Failed to load tax types');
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
    const name = value.name.trim();
    const percentage = Number(value.percentage || 0);
    const typeId = Number(value.type_id);
    const isActive = value.is_active !== false;
    const isVat = value.is_vat === true;
    const accountId = value.account_id ? Number(value.account_id) : null;

    if (this.isEditMode && this.tax) {
      if (!this.isUpdateDirty()) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      const payload: UpdateTaxPayload = {
        id: this.tax.id,
      };

      if (name !== this.tax.name.trim()) {
        payload.name = name;
      }

      const initialPercentage = Number(this.tax.percentage || 0);
      if (percentage !== initialPercentage) {
        payload.percentage = percentage;
      }

      const initialTypeId = Number(this.tax.type_id || 0);
      if (typeId !== initialTypeId) {
        payload.type_id = typeId;
      }

      const initialIsActive = this.tax.is_active !== false;
      if (isActive !== initialIsActive) {
        payload.is_active = isActive;
      }

      const initialIsVat = this.tax.is_vat === true;
      if (isVat !== initialIsVat) {
        payload.is_vat = isVat;
      }

      const initialAccountId = this.tax.account_id ? Number(this.tax.account_id) : null;
      if (accountId !== initialAccountId) {
        payload.account_id = accountId;
      }

      if (Object.keys(payload).length <= 1) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.isSubmitting.set(true);
      this.taxService.updateTax(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (response) => {
          this.isSubmitting.set(false);

          if (!response.status) {
            this.toastService.error(response.message?.trim() || 'Failed to save tax');
            return;
          }

          this.toastService.success(response.message?.trim() || 'Tax updated successfully');
          this.activeModal.close(true);
        },
        error: (error: any) => {
          this.isSubmitting.set(false);
          this.toastService.error(error?.error?.message || error.message?.trim() || 'Failed to save tax');
        },
      });
      return;
    }

    this.isSubmitting.set(true);
    this.taxService
      .createTax({
        name,
        percentage,
        type_id: typeId,
        is_active: isActive,
        is_vat: isVat,
        account_id: accountId,
      } satisfies CreateTaxPayload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSubmitting.set(false);

          if (!response.status) {
            this.toastService.error(response.message?.trim() || 'Failed to save tax');
            return;
          }

          this.toastService.success(response.message?.trim() || 'Tax created successfully');
          this.activeModal.close(true);
        },
        error: (error: any) => {
          this.isSubmitting.set(false);
          this.toastService.error(error?.error?.message || error.message?.trim() || 'Failed to save tax');
        },
      });
  }
}
