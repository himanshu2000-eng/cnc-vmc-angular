import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Input,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../../core/services/toast.service';
import {
  AdminPaymentTermListItem,
  CreateAdminPaymentTermRequest,
  UpdateAdminPaymentTermRequest,
} from '../payment-terms.model';
import { AdminPaymentTermsService } from '../payment-terms.service';

@Component({
  selector: 'app-add-edit-admin-payment-term',
  standalone: false,
  templateUrl: './add-edit-admin-payment-term.component.html',
  styleUrl: './add-edit-admin-payment-term.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditAdminPaymentTermComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly paymentTermsService = inject(AdminPaymentTermsService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() paymentTerm: AdminPaymentTermListItem | null = null;

  readonly isSubmitting = signal(false);
  private originalValues = { name: '', days: 0 };

  readonly form = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    days: [null as number | null, [Validators.required, Validators.min(0)]],
  });

  get isEditMode(): boolean {
    return this.paymentTerm !== null;
  }

  ngOnInit(): void {
    if (!this.paymentTerm) return;
    this.originalValues = {
      name: String(this.paymentTerm.name ?? '').trim(),
      days: Number(this.paymentTerm.days) || 0,
    };
    this.form.patchValue({
      name: this.originalValues.name,
      days: this.originalValues.days,
    });
  }

  close(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  submit(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (this.isSubmitting()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const formValues = this.form.getRawValue();
    const name = formValues.name.trim();
    const days = Number(formValues.days);
    if (!name || !Number.isSafeInteger(days) || days < 0) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.paymentTerm) {
      if (name === this.originalValues.name && days === this.originalValues.days) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      const updatePayload: UpdateAdminPaymentTermRequest = {
        res_id: this.paymentTerm.id,
        name,
        days,
      };
      this.submitUpdate(updatePayload);
      return;
    }

    this.submitCreate({ name, days });
  }

  private submitCreate(payload: CreateAdminPaymentTermRequest): void {
    this.isSubmitting.set(true);
    this.paymentTermsService
      .createPaymentTerm(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSubmitting.set(false);
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to create payment term');
            return;
          }
          this.toastService.success(response.message?.trim() || 'Payment term created successfully');
          this.activeModal.close(true);
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to create payment term');
        },
      });
  }

  private submitUpdate(payload: UpdateAdminPaymentTermRequest): void {
    this.isSubmitting.set(true);
    this.paymentTermsService
      .updatePaymentTerm(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSubmitting.set(false);
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to update payment term');
            return;
          }
          this.toastService.success(response.message?.trim() || 'Payment term updated successfully');
          this.activeModal.close(true);
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to update payment term');
        },
      });
  }
}
