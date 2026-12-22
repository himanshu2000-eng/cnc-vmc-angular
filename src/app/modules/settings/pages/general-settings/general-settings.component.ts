import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs/operators';
import { FormBuilder, Validators } from '@angular/forms';
import { GetGeneralSettingsResponse, UpdateSettingsFormPayload } from './general-settings.model';
import { ToastService } from '../../../../core/services/toast.service';
import { SettingsService } from './general-settings.service';

@Component({
  selector: 'app-general-settings',
  templateUrl: './general-settings.component.html',
  styleUrl: './general-settings.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GeneralSettingsComponent implements OnInit {
  private readonly settingsService = inject(SettingsService);
  private readonly toastService = inject(ToastService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly isLoading = signal(false);
  readonly isEditing = signal(false);
  readonly isSaving = signal(false);

  private originalData: Record<string, string> = {};

  readonly settingsForm = this.formBuilder.nonNullable.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    tagline: [''],
    logo_url: [''],
  });

  ngOnInit(): void {
    this.settingsForm.disable();
    this.loadGeneralSettings();
  }

  private loadGeneralSettings(): void {
    this.isLoading.set(true);

    this.settingsService.getGeneralSettings(1).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response: GetGeneralSettingsResponse) => {
        this.isLoading.set(false);
        if (response.status && response.data) {
          this.populateForm(response.data);
        } else {
          this.toastService.error(response.message || 'Failed to load general settings');
        }
      },
      error: (error: Error) => {
        this.isLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to load general settings');
      },
    });
  }

  private populateForm(data: Record<string, unknown>): void {
    this.originalData = {
      name: this.getStringValue(data, 'name'),
      email: this.getStringValue(data, 'email'),
      tagline: this.getStringValue(data, 'tagline'),
      logo_url: this.getStringValue(data, 'logo_url'),
    };
    this.settingsForm.patchValue(this.originalData);
  }

  private getStringValue(data: Record<string, unknown>, key: string): string {
    const value = data[key];
    return typeof value === 'string' ? value : '';
  }

  toggleEdit(): void {
    if (!this.isEditing()) {
      this.isEditing.set(true);
      this.settingsForm.enable();
      this.settingsForm.markAsUntouched();
    }
  }

  cancelEdit(): void {
    this.isEditing.set(false);
    this.settingsForm.disable();
    this.settingsForm.reset();
    this.settingsForm.markAsUntouched();
    this.loadGeneralSettings();
  }

  saveSettings(): void {
    this.settingsForm.markAllAsTouched();

    if (this.settingsForm.invalid) {
      this.toastService.error('Please fix all validation errors before saving');
      return;
    }

    const values = this.settingsForm.getRawValue();

    if (!values.name || values.name.trim() === '') {
      this.toastService.error('Company name is required');
      return;
    }

    if (!values.email || !this.isValidEmail(values.email)) {
      this.toastService.error('Please enter a valid email address');
      return;
    }

    const payload: UpdateSettingsFormPayload = {};
    if (values.name !== this.originalData['name']) payload.name = values.name;
    if (values.email !== this.originalData['email']) payload.email = values.email;
    if (values.tagline !== this.originalData['tagline']) payload.tagline = values.tagline;
    if (values.logo_url !== this.originalData['logo_url']) payload.logo_url = values.logo_url;

    if (Object.keys(payload).length === 0) {
      this.toastService.info('No changes detected');
      return;
    }

    this.isSaving.set(true);

    this.settingsService.updateSettingsForm(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSaving.set(false);
        if (response.status) {
          this.isEditing.set(false);
          this.settingsForm.disable();
          this.toastService.success(response.message?.trim() || 'Settings saved successfully');
          this.loadGeneralSettings();
        } else {
          this.toastService.error(response.message?.trim() || 'Failed to save settings');
        }
      },
      error: (error: Error) => {
        this.isSaving.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to save settings');
      },
    });
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
}
