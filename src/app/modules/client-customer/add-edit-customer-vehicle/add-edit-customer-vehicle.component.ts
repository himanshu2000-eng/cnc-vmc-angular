import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../core/services/toast.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import {
  CreateCustomerVehicleRequest,
  CustomerVehicle,
  UpdateCustomerVehicleRequest,
} from '../client-customer.model';
import { ClientCustomerService } from '../client-customer.service';

@Component({
  selector: 'app-add-edit-customer-vehicle',
  standalone: false,
  templateUrl: './add-edit-customer-vehicle.component.html',
  styleUrl: './add-edit-customer-vehicle.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditCustomerVehicleComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly clientCustomerService = inject(ClientCustomerService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input({ required: true }) customerId!: number;
  @Input() vehicle: CustomerVehicle | null = null;

  readonly isSubmitting = signal(false);

  readonly form = this.formBuilder.group({
    name: ['', [Validators.required]],
    number: ['', [Validators.required]],
  });

  get isEditMode(): boolean {
    return this.vehicle !== null && Boolean(this.vehicle.id);
  }

  ngOnInit(): void {
    if (this.vehicle) {
      this.form.patchValue({
        name: this.vehicle.name || '',
        number: this.vehicle.number || '',
      });
    }
  }

  close(): void {
    if (!this.isSubmitting()) {
      this.activeModal.dismiss();
    }
  }

  submit(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();

    if (this.isSubmitting()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const name = this.form.controls.name.value?.trim() || '';
    const numberVal = this.form.controls.number.value?.trim() || '';

    if (!name || !numberVal) {
      this.toastService.error('Please enter vehicle name and number');
      return;
    }

    this.isSubmitting.set(true);

    if (this.isEditMode && this.vehicle) {
      const origName = (this.vehicle.name || '').trim();
      const origNumber = (this.vehicle.number || '').trim();
      const isNameChanged = name !== origName;
      const isNumberChanged = numberVal !== origNumber;

      if (!isNameChanged && !isNumberChanged) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      const payload: UpdateCustomerVehicleRequest = {
        id: this.vehicle.id,
      };

      if (isNameChanged) {
        payload.name = name;
      }
      if (isNumberChanged) {
        payload.number = numberVal;
      }

      this.clientCustomerService
        .updateCustomerVehicle(payload)
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (response) => {
            this.isSubmitting.set(false);
            if (response.status === false) {
              this.toastService.error(response.message?.trim() || 'Failed to update vehicle');
              return;
            }
            this.toastService.success(response.message?.trim() || 'Vehicle updated successfully');
            this.activeModal.close(true);
          },
          error: (error: unknown) => {
            this.isSubmitting.set(false);
            this.toastService.error(extractApiErrorMessage(error, 'Failed to update vehicle'));
          },
        });
    } else {
      const payload: CreateCustomerVehicleRequest = {
        customer_id: this.customerId,
        name,
        number: numberVal,
      };

      this.clientCustomerService
        .createCustomerVehicle(payload)
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (response) => {
            this.isSubmitting.set(false);
            if (response.status === false) {
              this.toastService.error(response.message?.trim() || 'Failed to create vehicle');
              return;
            }
            this.toastService.success(response.message?.trim() || 'Vehicle created successfully');
            this.activeModal.close(true);
          },
          error: (error: unknown) => {
            this.isSubmitting.set(false);
            this.toastService.error(extractApiErrorMessage(error, 'Failed to create vehicle'));
          },
        });
    }
  }
}
