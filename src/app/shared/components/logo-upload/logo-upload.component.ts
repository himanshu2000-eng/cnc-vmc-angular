import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  NgZone,
  Optional,
  Self,
  ViewChild,
  inject,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NgControl } from '@angular/forms';
import { LogoDocument } from './logo-upload.model';
import { MAX_IMAGE_BYTES, compressImage } from '../../utils/image.util';

const ACCEPTED_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);

@Component({
  selector: 'app-logo-upload',
  templateUrl: './logo-upload.component.html',
  styleUrl: './logo-upload.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LogoUploadComponent implements ControlValueAccessor {
  readonly required = input(false);
  readonly label = input('Image');
  /** Existing remote image URL shown until a new file is selected. */
  readonly existingImageUrl = input<string | null>(null);
  readonly placeholderImage = input<string | null>(null);

  @ViewChild('fileInput') private readonly fileInput?: ElementRef<HTMLInputElement>;

  readonly previewUrl = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly isDisabled = signal(false);

  private documentValue: LogoDocument | null = null;
  private onChange: (value: LogoDocument | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly ngZone = inject(NgZone);

  constructor(@Optional() @Self() public readonly ngControl: NgControl | null) {
    if (this.ngControl) {
      this.ngControl.valueAccessor = this;
    }
  }

  displayPreviewUrl(): string | null {
    if (this.previewUrl()) {
      return this.previewUrl();
    }
    return this.existingImageUrl() || null;
  }

  readonly showError = (): boolean => {
    if (this.errorMessage()) return true;
    const control = this.ngControl?.control;
    return !!(this.required() && control?.touched && control.invalid && !this.documentValue);
  };

  writeValue(value: LogoDocument | null): void {
    this.documentValue = value;
    const preview = value?.base64_data?.startsWith('data:')
      ? value.base64_data
      : value?.base64_data && value.content_type
        ? `data:${value.content_type};base64,${value.base64_data}`
        : null;
    this.previewUrl.set(preview);
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: LogoDocument | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  openFilePicker(): void {
    if (this.isDisabled()) return;
    this.onTouched();
    this.cdr.markForCheck();
    this.fileInput?.nativeElement.click();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';

    if (!file) {
      return;
    }

    if (!ACCEPTED_TYPES.has(file.type)) {
      this.ngZone.run(() => {
        this.errorMessage.set('Please select a valid image (PNG, JPG, WEBP, or GIF)');
        this.clearValue();
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const image = await compressImage(result, file.name || 'profile.png', file.type || 'image/png');
      this.ngZone.run(() => {
        if (!image) {
          this.errorMessage.set('Failed to read image');
          this.clearValue();
          return;
        }

        if (image.size > MAX_IMAGE_BYTES) {
          this.errorMessage.set('Image must be 5 MB or smaller');
          this.clearValue();
          return;
        }

        const document: LogoDocument = {
          base64_data: image.dataUrl,
          content_type: image.contentType,
          filename: image.fileName,
        };

        this.errorMessage.set(null);
        this.documentValue = document;
        this.previewUrl.set(image.dataUrl);
        this.onChange(document);
        this.onTouched();
        this.ngControl?.control?.markAsDirty();
        this.cdr.markForCheck();
      });
    };

    reader.onerror = () => {
      this.ngZone.run(() => {
        this.errorMessage.set('Failed to read image');
        this.clearValue();
      });
    };

    reader.readAsDataURL(file);
  }

  private clearValue(): void {
    this.documentValue = null;
    this.previewUrl.set(null);
    this.onChange(null);
    this.cdr.markForCheck();
  }
}
