import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../../../shared/components/common-dropdown/common-dropdown.component';
import { PaymentTypeMasterOption } from '../../../../../master-data/pages/payment-methods/payment-methods.model';
import { InitialPaymentType } from '../../../initial-data-template.model';
import { InitialDataTemplateService } from '../../../initial-data-template.service';
import { InitialDataTemplateStore } from '../../../initial-data-template.store';

@Component({
  selector: 'app-add-edit-initial-payment-type-modal',
  templateUrl: './add-edit-initial-payment-type-modal.component.html',
  styleUrls: ['./add-edit-initial-payment-type-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditInitialPaymentTypeModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly templateService = inject(InitialDataTemplateService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() paymentType: InitialPaymentType | null = null;

  readonly isSubmitting = signal(false);
  readonly isTypesLoading = signal(false);
  private readonly masterTypes = signal<PaymentTypeMasterOption[]>([]);

  readonly typeOptions = computed<CommonDropdownOption[]>(() =>
    this.masterTypes().map((t) => ({
      id: t.id,
      name: t.name,
    })),
  );

  readonly form = this.formBuilder.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    type_id: [null as number | null, [Validators.required]],
  });

  get isEditMode(): boolean {
    return this.paymentType !== null;
  }

  ngOnInit(): void {
    this.loadTypes();
    if (!this.paymentType) return;
    this.form.patchValue({
      name: this.paymentType.name ?? '',
      type_id: this.paymentType.type_id ?? null,
    });
  }

  loadTypes(): void {
    this.isTypesLoading.set(true);
    this.templateService
      .getPaymentTypeMasterDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isTypesLoading.set(false);
          const list = Array.isArray(response.data) ? response.data : [];
          this.masterTypes.set(list);
          if (!this.form.controls.type_id.value && !this.isEditMode && list.length > 0) {
            this.form.controls.type_id.setValue(list[0].id);
          }
        },
        error: () => this.isTypesLoading.set(false),
      });
  }

  close(): void {
    this.activeModal.dismiss();
  }

  submit(event?: Event): void {
    event?.preventDefault();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const formValue = this.form.getRawValue();
    const selectedType = this.masterTypes().find((t) => t.id === formValue.type_id);

    this.isSubmitting.set(true);
    this.templateStore.savePaymentType({
      id: this.paymentType?.id ?? null,
      name: (formValue.name ?? '').trim(),
      type_id: formValue.type_id!,
      type_name: selectedType?.name ?? null,
      type_code: selectedType?.code ?? null,
    });
    this.isSubmitting.set(false);
    this.toastService.success(
      this.isEditMode ? 'Payment method updated successfully' : 'Payment method created successfully',
    );
    this.activeModal.close(true);
  }
}
