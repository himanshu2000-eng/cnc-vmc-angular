import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs/operators';
import { FormBuilder, Validators } from '@angular/forms';
import {
  GetMailServerSettingsResponse,
  MailServerRecord,
  UpdateSettingsFormPayload,
} from '../general-settings/general-settings.model';
import { ToastService } from '../../../../core/services/toast.service';
import { SettingsService } from '../general-settings/general-settings.service';

@Component({
  selector: 'app-mail-server-settings',
  templateUrl: './mail-server-settings.component.html',
  styleUrl: './mail-server-settings.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MailServerSettingsComponent implements OnInit {
  private readonly settingsService = inject(SettingsService);
  private readonly toastService = inject(ToastService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly isLoading = signal(false);
  readonly isEditing = signal(false);
  readonly isSaving = signal(false);
  readonly hasPassword = signal(false);

  private originalData: MailServerRecord = {};

  readonly mailServerForm = this.formBuilder.nonNullable.group({
    server: ['', Validators.required],
    port: [587, [Validators.required, Validators.min(1), Validators.max(65535)]],
    use_tls: [false],
    use_ssl: [false],
    username: ['', Validators.required],
    password: ['', Validators.required],
    default_sender: ['', [Validators.required, Validators.email]],
  });

  ngOnInit(): void {
    this.mailServerForm.disable();
    this.loadMailServerSettings();
  }

  private loadMailServerSettings(): void {
    this.isLoading.set(true);

    this.settingsService.getMailServerSettings(1).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response: GetMailServerSettingsResponse) => {
        this.isLoading.set(false);
        if (response.status && response.data?.record) {
          this.populateForm(response.data.record);
        } else {
          this.toastService.error(response.message || 'Failed to load mail server settings');
        }
      },
      error: (error: Error) => {
        this.isLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to load mail server settings');
      },
    });
  }

  private populateForm(record: MailServerRecord): void {
    this.originalData = {
      server: record.server || '',
      port: record.port || 587,
      use_tls: record.use_tls ?? false,
      use_ssl: record.use_ssl ?? false,
      username: record.username || '',
      has_password: record.has_password,
      default_sender: record.default_sender || '',
    };

    this.hasPassword.set(!!record.has_password);
    this.mailServerForm.controls.password.setValidators(record.has_password ? [] : [Validators.required]);
    this.mailServerForm.patchValue({ ...this.originalData, password: '' });
  }

  toggleEdit(): void {
    if (!this.isEditing()) {
      this.isEditing.set(true);
      this.mailServerForm.enable();
      this.mailServerForm.markAsUntouched();
    }
  }

  cancelEdit(): void {
    this.isEditing.set(false);
    this.mailServerForm.disable();
    this.mailServerForm.reset();
    this.mailServerForm.markAsUntouched();
    this.loadMailServerSettings();
  }

  saveSettings(): void {
    this.mailServerForm.markAllAsTouched();

    if (this.mailServerForm.invalid) {
      this.toastService.error('Please fix all validation errors before saving');
      return;
    }

    const values = this.mailServerForm.getRawValue();

    const payload: UpdateSettingsFormPayload = {};
    if (values.server !== this.originalData.server) payload.server = values.server;
    if (values.port !== this.originalData.port) payload.port = values.port;
    if (values.use_tls !== this.originalData.use_tls) payload.use_tls = values.use_tls;
    if (values.use_ssl !== this.originalData.use_ssl) payload.use_ssl = values.use_ssl;
    if (values.username !== this.originalData.username) payload.username = values.username;
    if (values.password) payload.password = values.password;
    if (values.default_sender !== this.originalData.default_sender) payload.default_sender = values.default_sender;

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
          this.mailServerForm.disable();
          this.toastService.success(response.message?.trim() || 'Mail server settings saved successfully');
          this.loadMailServerSettings();
        } else {
          this.toastService.error(response.message?.trim() || 'Failed to save mail server settings');
        }
      },
      error: (error: Error) => {
        this.isSaving.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to save mail server settings');
      },
    });
  }
}
