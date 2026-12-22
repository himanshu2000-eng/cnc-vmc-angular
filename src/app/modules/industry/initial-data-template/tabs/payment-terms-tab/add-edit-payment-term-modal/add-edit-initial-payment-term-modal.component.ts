import { ChangeDetectionStrategy, Component, Input, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../../../core/services/toast.service';
import { InitialPaymentTerm } from '../../../initial-data-template.model';
import { InitialDataTemplateStore } from '../../../initial-data-template.store';

@Component({
  selector: 'app-add-edit-initial-payment-term-modal',
  templateUrl: './add-edit-initial-payment-term-modal.component.html',
  styleUrls: ['./add-edit-initial-payment-term-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditInitialPaymentTermModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly toastService = inject(ToastService);

  @Input() paymentTerm: InitialPaymentTerm | null = null;

  readonly isSubmitting = signal(false);

  readonly form = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    days: [null as number | null, [Validators.required, Validators.min(0)]],
  });

  get isEditMode(): boolean {
    return this.paymentTerm !== null;
  }

  ngOnInit(): void {
    if (!this.paymentTerm) return;
    this.form.patchValue({
      name: this.paymentTerm.name ?? '',
      days: Number(this.paymentTerm.days) || 0,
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
    const name = formValue.name.trim();
    const days = Number(formValue.days);
    if (!name || !Number.isFinite(days) || days < 0) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.templateStore.savePaymentTerm({
      id: this.paymentTerm?.id ?? null,
      name,
      days,
    });
    this.isSubmitting.set(false);
    this.toastService.success(
      this.isEditMode ? 'Payment term updated successfully' : 'Payment term created successfully',
    );
    this.activeModal.close(true);
  }
}
