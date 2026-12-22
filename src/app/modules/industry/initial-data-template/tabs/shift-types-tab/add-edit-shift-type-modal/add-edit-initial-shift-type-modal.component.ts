import { ChangeDetectionStrategy, Component, Input, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../../../core/services/toast.service';
import { InitialShiftType, toStoredClockTime, toTimeInputValue } from '../../../initial-data-template.model';
import { InitialDataTemplateStore } from '../../../initial-data-template.store';

@Component({
  selector: 'app-add-edit-initial-shift-type-modal',
  templateUrl: './add-edit-initial-shift-type-modal.component.html',
  styleUrls: ['./add-edit-initial-shift-type-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditInitialShiftTypeModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly toastService = inject(ToastService);

  @Input() shiftType: InitialShiftType | null = null;

  readonly isSubmitting = signal(false);

  readonly form = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    start_time: ['', [Validators.required]],
    end_time: ['', [Validators.required]],
  });

  get isEditMode(): boolean {
    return this.shiftType !== null;
  }

  ngOnInit(): void {
    if (!this.shiftType) return;
    this.form.patchValue({
      name: this.shiftType.name ?? '',
      start_time: toTimeInputValue(this.shiftType.start_time),
      end_time: toTimeInputValue(this.shiftType.end_time),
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
    this.isSubmitting.set(true);
    this.templateStore.saveShiftType({
      id: this.shiftType?.id ?? null,
      name: formValue.name,
      start_time: toStoredClockTime(formValue.start_time),
      end_time: toStoredClockTime(formValue.end_time),
    });
    this.isSubmitting.set(false);
    this.toastService.success(
      this.isEditMode ? 'Shift type template updated successfully' : 'Shift type template created successfully',
    );
    this.activeModal.close(true);
  }
}
