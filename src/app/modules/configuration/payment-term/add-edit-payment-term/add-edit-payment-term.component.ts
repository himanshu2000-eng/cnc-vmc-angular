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
import { ToastService } from '../../../../core/services/toast.service';
import {
  ClientPaymentTermListItem,
  CreateClientPaymentTermPayload,
  UpdateClientPaymentTermPayload,
} from '../payment-term.model';
import { PaymentTermService } from '../payment-term.service';

@Component({
  selector: 'app-add-edit-payment-term',
  standalone: false,
  templateUrl: './add-edit-payment-term.component.html',
  styleUrl: './add-edit-payment-term.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditPaymentTermComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly fb = inject(FormBuilder);
  private readonly paymentTermService = inject(PaymentTermService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() paymentTerm: ClientPaymentTermListItem | null = null;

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
    if (!this.isSubmitting()) {
      this.activeModal.dismiss();
    }
  }

  submit(event?: Event): void {
    event?.preventDefault();
    if (this.isSubmitting()) return;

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

      const payload: UpdateClientPaymentTermPayload = {
        res_id: this.paymentTerm.id,
        name,
        days,
      };

      this.isSubmitting.set(true);
      this.paymentTermService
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
      return;
    }

    const payload: CreateClientPaymentTermPayload = { name, days };
    this.isSubmitting.set(true);
    this.paymentTermService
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
}
