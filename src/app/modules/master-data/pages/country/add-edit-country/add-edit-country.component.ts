import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../../core/services/toast.service';
import { CommonHelperService } from '../../../../../shared/services/common-helper.service';
import { CountryListItem, CreateCountryPayload, UpdateCountryPayload } from '../country.model';
import { CountryService } from '../country.service';

@Component({
  selector: 'app-add-edit-country',
  standalone: false,
  templateUrl: './add-edit-country.component.html',
  styleUrl: './add-edit-country.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditCountryComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly countryService = inject(CountryService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() country: CountryListItem | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);

  readonly form = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
  });

  get isUpdateMode(): boolean {
    return this.country !== null;
  }

  ngOnInit(): void {
    if (!this.country) return;

    this.originalData = JSON.parse(JSON.stringify(this.country));
    this.form.reset({ name: this.country.name });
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
      this.toastService.error('Country name is required');
      return;
    }

    const name = this.form.controls.name.value.trim();
    if (!name) {
      this.toastService.error('Country name is required');
      return;
    }

    if (this.isUpdateMode) {
      const countryId = this.commonHelper.getRecordId(this.country?.id);
      if (countryId === null) {
        this.toastService.error('Country ID not found');
        return;
      }

      const updatePayload = this.createUpdatePayload(countryId, name);
      if (!updatePayload) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.saveCountry(
        this.countryService.updateCountry(updatePayload),
        'update',
      );
      return;
    }

    this.saveCountry(this.countryService.createCountry(this.createPayload(name)), 'create');
  }

  private saveCountry(
    request: ReturnType<CountryService['createCountry']> | ReturnType<CountryService['updateCountry']>,
    action: 'create' | 'update',
  ): void {
    this.isSubmitting.set(true);
    request.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);

        if (response.status === false) {
          this.toastService.error(response.message?.trim() || `Failed to ${action} country`);
          return;
        }

        this.toastService.success(response.message?.trim() || `Country ${action}d successfully`);
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || `Failed to ${action} country`);
      },
    });
  }

  private createPayload(name: string): CreateCountryPayload {
    return { name };
  }

  private createUpdatePayload(countryId: number, name: string): UpdateCountryPayload | null {
    const originalName = String(this.originalData?.name ?? this.country?.name ?? '').trim();
    if (name === originalName) {
      return null;
    }
    return { res_id: countryId, name };
  }
}
