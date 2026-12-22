import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../../../../../core/services/toast.service';
import { ShiftTypeFormResponse, ShiftTypeListItem } from '../../../../../../configuration/shift-type/shift-type.model';
import { convertLocalTimeToUtc, toLocalTimeInputFromUtc } from '../../../../../../../shared/utils/date.util';
import { DataTemplateShiftTypesService } from '../shift-types-tab.service';

@Component({
  selector: 'app-add-edit-template-shift-type-modal',
  templateUrl: './add-edit-shift-type-modal.component.html',
  styleUrls: ['./add-edit-shift-type-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditTemplateShiftTypeModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly fb = inject(FormBuilder);
  private readonly shiftTypeService = inject(DataTemplateShiftTypesService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() shiftType: ShiftTypeListItem | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);
  readonly isDetailsLoading = signal(false);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    start_time: ['', [Validators.required]],
    end_time: ['', [Validators.required]],
  });

  get isEditMode(): boolean {
    return this.shiftType !== null;
  }

  ngOnInit(): void {
    if (!this.shiftType) return;
    const initialName = String(this.shiftType.name ?? '').trim();
    const initialStart = toLocalTimeInputFromUtc(this.shiftType.start_time);
    const initialEnd = toLocalTimeInputFromUtc(this.shiftType.end_time);

    this.originalData = JSON.parse(JSON.stringify({
      name: initialName,
      start_time: initialStart,
      end_time: initialEnd,
    }));

    this.form.patchValue({
      name: initialName,
      start_time: initialStart,
      end_time: initialEnd,
    });

    this.loadFormDetails(this.shiftType.id);
  }

  private readFormRecord(
    response: ShiftTypeFormResponse,
  ): Pick<ShiftTypeListItem, 'name' | 'start_time' | 'end_time'> | null {
    const record = this.findShiftRecord(response);
    if (!record?.name && !record?.start_time && !record?.end_time) return null;

    return {
      name: String(record.name ?? ''),
      start_time: String(record.start_time ?? ''),
      end_time: String(record.end_time ?? ''),
    };
  }

  private findShiftRecord(value: unknown): Partial<ShiftTypeListItem> | null {
    const current = Array.isArray(value) ? value[0] : value;
    if (!current || typeof current !== 'object') return null;

    const record = current as Partial<ShiftTypeListItem> & { data?: unknown };
    if (record.name || record.start_time || record.end_time) return record;
    if ('data' in record) return this.findShiftRecord(record.data);
    return null;
  }

  private loadFormDetails(shiftTypeId: number): void {
    if (!Number.isFinite(shiftTypeId) || shiftTypeId <= 0) return;

    this.isDetailsLoading.set(true);
    this.shiftTypeService
      .getFuelShiftTypeForm(shiftTypeId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isDetailsLoading.set(false);
          const record = this.readFormRecord(response);
          if (response.status === false || !record) {
            this.toastService.error(response.message?.trim() || 'Failed to load shift type');
            return;
          }

          const localStart = toLocalTimeInputFromUtc(record.start_time);
          const localEnd = toLocalTimeInputFromUtc(record.end_time);
          const cleanName = String(record.name ?? '').trim();

          this.originalData = JSON.parse(JSON.stringify({
            name: cleanName,
            start_time: localStart,
            end_time: localEnd,
          }));

          this.form.patchValue({
            name: cleanName,
            start_time: localStart,
            end_time: localEnd,
          });
          if (this.shiftType) {
            this.shiftType = {
              ...this.shiftType,
              name: cleanName,
              start_time: record.start_time,
              end_time: record.end_time,
            };
          }
        },
        error: (error: Error) => {
          this.isDetailsLoading.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to load shift type');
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

    const val = this.form.getRawValue();
    const formattedStart = convertLocalTimeToUtc(val.start_time);
    const formattedEnd = convertLocalTimeToUtc(val.end_time);

    if (this.isEditMode && this.shiftType) {
      const updatePayload: { id: number; name?: string; start_time?: string; end_time?: string } = {
        id: this.shiftType.id,
      };

      const newName = val.name.trim();
      const origName = String(this.originalData['name'] ?? '').trim();
      if (newName !== origName) {
        updatePayload.name = newName;
      }

      const origStart = String(this.originalData['start_time'] ?? '');
      if (val.start_time !== origStart) {
        updatePayload.start_time = formattedStart;
      }

      const origEnd = String(this.originalData['end_time'] ?? '');
      if (val.end_time !== origEnd) {
        updatePayload.end_time = formattedEnd;
      }

      if (Object.keys(updatePayload).length <= 1) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.isSubmitting.set(true);

      this.shiftTypeService
        .updateFuelShiftType(updatePayload)
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.isSubmitting.set(false);
            if (res.status) {
              this.toastService.success(res.message || 'Shift type template updated successfully');
              this.activeModal.close(true);
            } else {
              this.toastService.error(res.message || 'Failed to update shift type template');
            }
          },
          error: (err) => {
            this.isSubmitting.set(false);
            this.toastService.error(err?.error?.message || 'Failed to update shift type template');
          },
        });
    } else {
      this.shiftTypeService
        .createFuelShiftType({
          name: val.name.trim(),
          start_time: formattedStart,
          end_time: formattedEnd,
        })
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.isSubmitting.set(false);
            if (res.status) {
              this.toastService.success(res.message || 'Shift type template created successfully');
              this.activeModal.close(true);
            } else {
              this.toastService.error(res.message || 'Failed to create shift type template');
            }
          },
          error: (err) => {
            this.isSubmitting.set(false);
            this.toastService.error(err?.error?.message || 'Failed to create shift type template');
          },
        });
    }
  }
}
