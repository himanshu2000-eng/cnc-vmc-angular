import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../../../../core/services/toast.service';
import { ClientTaxTypeDropdownItem } from '../../../../../../modules/configuration/client-tax/client-tax.model';
import { InitialTax } from '../../../initial-data-template.model';
import { InitialDataTemplateService } from '../../../initial-data-template.service';
import { InitialDataTemplateStore } from '../../../initial-data-template.store';

@Component({
  selector: 'app-add-edit-initial-tax-modal',
  templateUrl: './add-edit-initial-tax-modal.component.html',
  styleUrls: ['./add-edit-initial-tax-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditInitialTaxModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly templateService = inject(InitialDataTemplateService);
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() tax: InitialTax | null = null;

  readonly isSubmitting = signal(false);
  readonly taxTypeOptions = signal<ClientTaxTypeDropdownItem[]>([]);
  readonly isTaxTypeDropdownLoading = signal(false);
  readonly taxTypeDropdownLoaded = signal(false);
  readonly taxTypeDropdownLoadFailed = signal(false);
  private readonly formRevision = signal(0);

  readonly form = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    percentage: [null as number | null, [Validators.min(0)]],
    type_id: [null as number | null, [Validators.required, Validators.min(1)]],
    is_active: [true],
    is_vat: [false],
    min_unit_tax: [null as number | null, [Validators.min(0)]],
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

  ngOnInit(): void {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.formRevision.update((revision) => revision + 1);
    });
    this.loadTaxTypeDropdown();

    if (!this.tax) return;
    this.form.patchValue({
      name: this.tax.name ?? '',
      percentage: this.tax.percentage !== undefined && this.tax.percentage !== null ? Number(this.tax.percentage) : null,
      type_id: this.tax.type_id ?? null,
      is_active: this.tax.is_active !== false,
      is_vat: this.tax.is_vat === true,
      min_unit_tax: this.tax.min_unit_tax !== undefined && this.tax.min_unit_tax !== null ? Number(this.tax.min_unit_tax) : null,
    });
    this.formRevision.update((revision) => revision + 1);
  }

  loadTaxTypeDropdown(): void {
    if (this.isTaxTypeDropdownLoading()) return;
    this.isTaxTypeDropdownLoading.set(true);
    this.taxTypeDropdownLoadFailed.set(false);

    this.templateService
      .getTaxTypeDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isTaxTypeDropdownLoading.set(false);
          this.taxTypeOptions.set(response?.data ?? []);
          this.taxTypeDropdownLoaded.set(true);
        },
        error: () => {
          this.isTaxTypeDropdownLoading.set(false);
          this.taxTypeDropdownLoadFailed.set(true);
        },
      });
  }

  ensureTaxTypeOptions(): void {
    if (!this.taxTypeDropdownLoaded() && !this.isTaxTypeDropdownLoading()) {
      this.loadTaxTypeDropdown();
    }
  }

  toggleActiveStatus(): void {
    this.form.controls.is_active.setValue(!this.form.controls.is_active.value);
    this.form.controls.is_active.markAsDirty();
    this.formRevision.update((revision) => revision + 1);
  }

  toggleVat(): void {
    this.form.controls.is_vat.setValue(!this.form.controls.is_vat.value);
    this.form.controls.is_vat.markAsDirty();
    this.formRevision.update((revision) => revision + 1);
  }

  close(): void {
    this.activeModal.dismiss();
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const formValue = this.form.getRawValue();
    const typeId = Number(formValue.type_id);
    const selectedType = this.taxTypeOptions().find((option) => option.id === typeId);
    this.isSubmitting.set(true);
    this.templateStore.saveTax({
      id: this.tax?.id ?? null,
      name: formValue.name,
      percentage: Number(formValue.percentage || 0),
      type_id: typeId,
      type_name: selectedType?.name || this.tax?.type_name || '',
      is_active: formValue.is_active !== false,
      is_vat: formValue.is_vat === true,
      min_unit_tax: Number(formValue.min_unit_tax || 0),
    });
    this.isSubmitting.set(false);
    this.toastService.success(this.isEditMode ? 'Tax template updated successfully' : 'Tax template created successfully');
    this.activeModal.close(true);
  }
}
