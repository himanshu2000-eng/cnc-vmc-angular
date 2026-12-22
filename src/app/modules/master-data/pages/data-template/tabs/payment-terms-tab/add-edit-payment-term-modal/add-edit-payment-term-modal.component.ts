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
import { take } from 'rxjs';
import { ToastService } from '../../../../../../../core/services/toast.service';
import {
  CreateTemplatePaymentTermPayload,
  TemplatePaymentTermListItem,
  UpdateTemplatePaymentTermPayload,
} from '../payment-terms-tab.model';
import { DataTemplatePaymentTermsService } from '../payment-terms-tab.service';

@Component({
  selector: 'app-add-edit-template-payment-term-modal',
  templateUrl: './add-edit-payment-term-modal.component.html',
  styleUrls: ['./add-edit-payment-term-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditTemplatePaymentTermModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly fb = inject(FormBuilder);
  private readonly paymentTermsService = inject(DataTemplatePaymentTermsService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() paymentTerm: TemplatePaymentTermListItem | null = null;

  readonly isSubmitting = signal(false);
  private originalValues = { name: '', days: 0 };

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    days: [null as number | null, [Validators.required, Validators.min(0)]],
  });

  get isEditMode(): boolean {
    return this.paymentTerm !== null;
  }

  ngOnInit(): void {
    if (!this.paymentTerm) return;
    this.originalValues = {
      name: (this.paymentTerm.name || '').trim(),
      days: Number(this.paymentTerm.days) || 0,
    };
    this.form.patchValue({
      name: this.originalValues.name,
      days: this.originalValues.days,
    });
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
    const name = formValue.name.trim();
    const days = Number(formValue.days);
    if (!name || !Number.isSafeInteger(days) || days < 0) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.isEditMode && this.paymentTerm) {
      if (name === this.originalValues.name && days === this.originalValues.days) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      const payload: UpdateTemplatePaymentTermPayload = {
        res_id: this.paymentTerm.id,
        name,
        days,
      };

      this.isSubmitting.set(true);
      this.paymentTermsService
        .updatePaymentTerm(payload)
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.isSubmitting.set(false);
            if (res?.status) {
              this.toastService.success(res.message || 'Payment term template updated successfully');
              this.activeModal.close(true);
            } else {
              this.toastService.error(res?.message || 'Failed to update payment term template');
            }
          },
          error: (err) => {
            this.isSubmitting.set(false);
            this.toastService.error(err?.error?.message || 'Failed to update payment term template');
          },
        });
      return;
    }

    const payload: CreateTemplatePaymentTermPayload = { name, days };
    this.isSubmitting.set(true);
    this.paymentTermsService
      .createPaymentTerm(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          if (res?.status) {
            this.toastService.success(res.message || 'Payment term template created successfully');
            this.activeModal.close(true);
          } else {
            this.toastService.error(res?.message || 'Failed to create payment term template');
          }
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.toastService.error(err?.error?.message || 'Failed to create payment term template');
        },
      });
  }
}
