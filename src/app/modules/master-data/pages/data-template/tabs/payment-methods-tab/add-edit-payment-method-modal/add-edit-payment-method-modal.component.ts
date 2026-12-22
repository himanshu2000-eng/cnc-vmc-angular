import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../../../../shared/components/common-dropdown/common-dropdown.component';
import {
  AdminPaymentTypeListItem,
  PaymentTypeMasterOption,
  UpdateAdminPaymentTypeRequest,
} from '../../../../payment-methods/payment-methods.model';
import { DataTemplatePaymentMethodsService } from '../payment-methods-tab.service';

@Component({
  selector: 'app-add-edit-template-payment-method-modal',
  templateUrl: './add-edit-payment-method-modal.component.html',
  styleUrls: ['./add-edit-payment-method-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditTemplatePaymentMethodModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly paymentMethodsService = inject(DataTemplatePaymentMethodsService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() paymentMethod: AdminPaymentTypeListItem | null = null;

  readonly isSubmitting = signal(false);
  readonly isDetailsLoading = signal(false);
  readonly isTypesLoading = signal(false);
  readonly typesLoadFailed = signal(false);
  readonly typeLabel = signal<string | null>(null);
  private readonly masterTypes = signal<PaymentTypeMasterOption[]>([]);
  private originalValues: { name: string; type_id: number | null } = { name: '', type_id: null };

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
    return this.paymentMethod !== null;
  }

  ngOnInit(): void {
    this.loadTypes();
    if (!this.paymentMethod) return;
    this.setFormValues(
      this.paymentMethod.name,
      this.paymentMethod.type_id,
      this.paymentMethod.type_name,
    );
    this.loadPaymentMethodDetails(this.paymentMethod.id);
  }

  loadTypes(): void {
    this.isTypesLoading.set(true);
    this.typesLoadFailed.set(false);

    this.paymentMethodsService
      .getPaymentTypeMasterDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isTypesLoading.set(false);
          if (response.status === false) {
            this.typesLoadFailed.set(true);
            return;
          }
          this.masterTypes.set(response.data ?? []);
          this.resolveTypeLabel();
        },
        error: () => {
          this.isTypesLoading.set(false);
          this.typesLoadFailed.set(true);
        },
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
    const name = (formValue.name ?? '').trim();

    if (this.isEditMode && this.paymentMethod) {
      const updateRequest: UpdateAdminPaymentTypeRequest = { res_id: this.paymentMethod.id };

      if (name !== this.originalValues.name) {
        updateRequest.name = name;
      }

      const origTypeId = this.originalValues.type_id;
      const currentTypeId = formValue.type_id ? Number(formValue.type_id) : null;
      if (currentTypeId !== origTypeId && currentTypeId !== null) {
        updateRequest.type_id = currentTypeId;
      }

      if (Object.keys(updateRequest).length <= 1) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.isSubmitting.set(true);

      this.paymentMethodsService
        .updatePaymentType(updateRequest)
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (response) => {
            this.isSubmitting.set(false);
            if (response.status) {
              this.toastService.success(response.message || 'Payment method template updated successfully');
              this.activeModal.close(true);
            } else {
              this.toastService.error(response.message || 'Failed to update payment method template');
            }
          },
          error: (error) => {
            this.isSubmitting.set(false);
            this.toastService.error(error?.error?.message || 'Failed to update payment method template');
          },
        });
    } else {
      this.isSubmitting.set(true);

      this.paymentMethodsService
        .createPaymentType({
          name,
          type_id: Number(formValue.type_id),
        })
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (response) => {
            this.isSubmitting.set(false);
            if (response.status) {
              this.toastService.success(response.message || 'Payment method template created successfully');
              this.activeModal.close(true);
            } else {
              this.toastService.error(response.message || 'Failed to create payment method template');
            }
          },
          error: (error) => {
            this.isSubmitting.set(false);
            this.toastService.error(error?.error?.message || 'Failed to create payment method template');
          },
        });
    }
  }

  private loadPaymentMethodDetails(paymentMethodId: number): void {
    this.isDetailsLoading.set(true);
    this.paymentMethodsService
      .getPaymentTypeForm(paymentMethodId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isDetailsLoading.set(false);
          if (response?.status && response.data) {
            this.setFormValues(
              response.data.name,
              response.data.type_id,
              response.data.type_name,
            );
          }
        },
        error: (error) => {
          this.isDetailsLoading.set(false);
          this.toastService.error(error?.error?.message || 'Failed to load payment method template');
        },
      });
  }

  private setFormValues(name: string, typeId?: number | null, typeName?: string | null): void {
    const resolvedTypeId = typeId ? Number(typeId) : null;
    this.originalValues = { name: (name ?? '').trim(), type_id: resolvedTypeId };
    this.form.patchValue(this.originalValues);
    if (typeName) {
      this.typeLabel.set(typeName);
    }
    this.resolveTypeLabel();
  }

  private resolveTypeLabel(): void {
    const currentId = this.form.controls.type_id.value;
    if (!currentId) return;
    const match = this.masterTypes().find((t) => Number(t.id) === Number(currentId));
    if (match) {
      this.typeLabel.set(match.name);
    }
  }
}
