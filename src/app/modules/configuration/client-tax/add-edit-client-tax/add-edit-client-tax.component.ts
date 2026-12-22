import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import {
  CreateClientTaxPayload,
  ClientTaxListItem,
  ClientTaxTypeDropdownItem,
  UpdateClientTaxPayload,
} from '../client-tax.model';
import { ClientTaxService } from '../client-tax.service';
import { CommonDropdownOption } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { ClientAccountDropdownItem } from '../../account-configuration/account-configuration.model';

@Component({
  selector: 'app-add-edit-client-tax',
  templateUrl: './add-edit-client-tax.component.html',
  styleUrls: ['./add-edit-client-tax.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditClientTaxComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly fb = inject(FormBuilder);
  private readonly clientTaxService = inject(ClientTaxService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() tax: ClientTaxListItem | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);
  readonly taxTypeOptions = signal<ClientTaxTypeDropdownItem[]>([]);
  readonly isTaxTypeDropdownLoading = signal(false);
  readonly taxTypeDropdownLoaded = signal(false);
  readonly taxTypeDropdownLoadFailed = signal(false);

  readonly isAccountsLoading = signal(false);
  readonly accountsLoadFailed = signal(false);
  readonly accountLabel = signal<string | null>(null);
  private readonly accounts = signal<ClientAccountDropdownItem[]>([]);

  private readonly formRevision = signal(0);
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    percentage: [null as number | null, [Validators.min(0)]],
    type_id: [null as number | null, [Validators.required, Validators.min(1)]],
    is_active: [true],
    is_vat: [false],
    min_unit_tax: [null as number | null, [Validators.min(0)]],
    account_id: [null as number | null],
  });

  readonly accountOptions = computed<CommonDropdownOption[]>(() =>
    this.accounts().map((acc) => ({
      id: acc.id,
      name: `${acc.code} - ${acc.name}`,
    })),
  );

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
    const currentMinUnitTax = Number(value.min_unit_tax || 0);
    const initialMinUnitTax = Number(this.tax.min_unit_tax || 0);
    const currentAccountId = value.account_id ? Number(value.account_id) : null;
    const initialAccountId = this.tax.account_id ? Number(this.tax.account_id) : null;

    return (
      value.name.trim() !== this.tax.name ||
      currentPercentage !== initialPercentage ||
      value.type_id !== (this.tax.type_id ?? null) ||
      value.is_active !== (this.tax.is_active !== false) ||
      value.is_vat !== (this.tax.is_vat === true) ||
      currentMinUnitTax !== initialMinUnitTax ||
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

    this.originalData = JSON.parse(JSON.stringify(this.tax));
    const accId = this.tax.account_id ? Number(this.tax.account_id) : null;
    this.form.patchValue({
      name: this.tax.name,
      percentage: this.tax.percentage !== undefined && this.tax.percentage !== null ? Number(this.tax.percentage) : null,
      type_id: this.tax.type_id ?? null,
      is_active: this.tax.is_active !== false,
      is_vat: this.tax.is_vat === true,
      min_unit_tax: this.tax.min_unit_tax !== undefined && this.tax.min_unit_tax !== null ? Number(this.tax.min_unit_tax) : null,
      account_id: accId,
    });
    if (this.tax.account_name) {
      this.accountLabel.set(this.tax.account_name);
    }
    this.resolveAccountLabel();
    this.formRevision.update((revision) => revision + 1);

    if (this.tax.type_id) {
      this.loadTaxTypeDropdown();
    }

    this.loadFormDetails(this.tax.id);
  }

  loadAccounts(): void {
    this.isAccountsLoading.set(true);
    this.accountsLoadFailed.set(false);

    this.clientTaxService
      .getAccountDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isAccountsLoading.set(false);
          if (response.status === false) {
            this.accountsLoadFailed.set(true);
            return;
          }
          this.accounts.set(response.data ?? []);
          this.resolveAccountLabel();
        },
        error: () => {
          this.isAccountsLoading.set(false);
          this.accountsLoadFailed.set(true);
        },
      });
  }

  private resolveAccountLabel(): void {
    const currentId = this.form.controls.account_id.value;
    if (!currentId) return;
    const match = this.accounts().find((a) => Number(a.id) === Number(currentId));
    if (match) {
      this.accountLabel.set(`${match.code} - ${match.name}`);
    }
  }

  ensureTaxTypeOptions(): void {
    if (!this.taxTypeDropdownLoaded() && !this.isTaxTypeDropdownLoading()) {
      this.loadTaxTypeDropdown();
    }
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

    this.clientTaxService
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
    const minUnitTax = Number(value.min_unit_tax || 0);
    const accountId = value.account_id ? Number(value.account_id) : null;

    if (this.isEditMode && this.tax) {
      if (!this.isUpdateDirty()) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      const payload: UpdateClientTaxPayload = {
        id: this.tax.id,
      };

      const origName = String(this.originalData?.name ?? this.tax.name ?? '').trim();
      if (name !== origName) {
        payload.name = name;
      }

      const initialPercentage = Number((this.originalData?.percentage ?? this.tax.percentage) || 0);
      if (percentage !== initialPercentage) {
        payload.percentage = percentage;
      }

      const initialTypeId = (this.originalData?.type_id ?? this.tax.type_id) ? Number(this.originalData?.type_id ?? this.tax.type_id) : 0;
      if (typeId !== initialTypeId) {
        payload.type_id = typeId;
      }

      const initialIsActive = (this.originalData?.is_active ?? this.tax.is_active) !== false;
      if (isActive !== initialIsActive) {
        payload.is_active = isActive;
      }

      const initialIsVat = (this.originalData?.is_vat ?? this.tax.is_vat) === true;
      if (isVat !== initialIsVat) {
        payload.is_vat = isVat;
      }

      const initialMinUnitTax = Number((this.originalData?.min_unit_tax ?? this.tax.min_unit_tax) || 0);
      if (minUnitTax !== initialMinUnitTax) {
        payload.min_unit_tax = minUnitTax;
      }

      const originalAccountId = (this.originalData?.account_id ?? this.tax.account_id)
        ? Number(this.originalData?.account_id ?? this.tax.account_id)
        : null;
      if (accountId !== originalAccountId) {
        payload.account_id = accountId;
      }

      if (Object.keys(payload).length <= 1) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.isSubmitting.set(true);
      this.clientTaxService.updateClientTax(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (response) => {
          this.isSubmitting.set(false);

          if (!response.status) {
            this.toastService.error(response.message?.trim() || 'Failed to save tax');
            return;
          }

          this.toastService.success(response.message?.trim() || 'Tax updated successfully');
          this.activeModal.close(true);
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to save tax');
        },
      });
      return;
    }

    this.isSubmitting.set(true);
    this.clientTaxService
      .createClientTax({
        name,
        percentage,
        type_id: typeId,
        is_active: isActive,
        is_vat: isVat,
        min_unit_tax: minUnitTax,
        account_id: accountId,
      } satisfies CreateClientTaxPayload)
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
        error: (error: Error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to save tax');
        },
      });
  }

  private loadFormDetails(taxId: number): void {
    if (!Number.isFinite(taxId) || taxId <= 0) return;

    this.clientTaxService.getClientTaxForm(taxId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        const raw = Array.isArray(response.data) ? response.data[0] : response.data;
        if (response.status === false || !raw || typeof raw !== 'object') return;

        const patch: {
          name?: string;
          percentage?: number;
          type_id?: number | null;
          is_active?: boolean;
          is_vat?: boolean;
          min_unit_tax?: number | null;
          account_id?: number | null;
        } = {};

        if (typeof raw.name === 'string') patch.name = raw.name;
        if (raw.percentage !== undefined && raw.percentage !== null) {
          patch.percentage = Number(raw.percentage);
        }
        if (raw.type_id !== undefined && raw.type_id !== null) {
          patch.type_id = Number(raw.type_id);
        }
        if (typeof raw.is_active === 'boolean') patch.is_active = raw.is_active;
        if (typeof raw.is_vat === 'boolean') patch.is_vat = raw.is_vat;
        if (raw.min_unit_tax !== undefined) {
          patch.min_unit_tax = raw.min_unit_tax !== null ? Number(raw.min_unit_tax) : null;
        }
        if (raw.account_id !== undefined) {
          patch.account_id = raw.account_id ? Number(raw.account_id) : null;
        }
        if (typeof raw.account_name === 'string') {
          this.accountLabel.set(raw.account_name);
        }

        if (Object.keys(patch).length === 0) return;

        this.form.patchValue(patch);
        this.resolveAccountLabel();
        this.formRevision.update((revision) => revision + 1);

        if (this.tax) {
          this.tax = {
            ...this.tax,
            ...patch,
            type_name: typeof raw.type_name === 'string' ? raw.type_name : this.tax.type_name,
            account_name: typeof raw.account_name === 'string' ? raw.account_name : this.tax.account_name,
          };
          this.originalData = JSON.parse(JSON.stringify(this.tax));
        }
      },
      error: () => { },
    });
  }
}
