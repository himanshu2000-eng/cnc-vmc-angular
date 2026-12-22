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
  output,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NgControl } from '@angular/forms';
import { LogoDocument } from '../logo-upload/logo-upload.model';
import { MultipleImageItem } from './multiple-image-upload.model';
import { MAX_IMAGE_BYTES, compressImage } from '../../utils/image.util';

const ACCEPTED_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);

@Component({
  selector: 'app-multiple-image-upload',
  templateUrl: './multiple-image-upload.component.html',
  styleUrl: './multiple-image-upload.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MultipleImageUploadComponent implements ControlValueAccessor {
  readonly label = input('Images');
  readonly hint = input('Upload one or more images.');
  readonly required = input(false);
  readonly disabled = input(false);
  readonly existingImages = input<MultipleImageItem[]>([]);
  /** When false, newly picked files are emitted and not kept in the control value. */
  readonly retainSelection = input(true);
  readonly allowExistingDelete = input(false);
  readonly deletingAttachmentId = input<number | null>(null);

  readonly filesAdded = output<LogoDocument[]>();
  readonly imagesChange = output<LogoDocument[]>();
  readonly existingImageDelete = output<MultipleImageItem>();

  @ViewChild('fileInput') private readonly fileInput?: ElementRef<HTMLInputElement>;

  readonly errorMessage = signal<string | null>(null);
  readonly isDisabled = signal(false);
  readonly documents = signal<LogoDocument[]>([]);

  private onChange: (value: LogoDocument[]) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly ngZone = inject(NgZone);

  constructor(@Optional() @Self() public readonly ngControl: NgControl | null) {
    if (this.ngControl) {
      this.ngControl.valueAccessor = this;
    }
  }

  writeValue(value: LogoDocument[] | null): void {
    this.documents.set(Array.isArray(value) ? value : []);
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: LogoDocument[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  pickerDisabled(): boolean {
    return this.disabled() || this.isDisabled();
  }

  openFilePicker(): void {
    if (this.pickerDisabled()) return;
    this.onTouched();
    this.fileInput?.nativeElement.click();
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length || this.pickerDisabled()) return;

    let pending = files.length;
    const accepted: LogoDocument[] = [];
    let error: string | null = null;

    for (const file of files) {
      if (!ACCEPTED_TYPES.has(file.type)) {
        error = 'Please select valid images (PNG, JPG, WEBP, or GIF)';
        pending -= 1;
        continue;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const image = await compressImage(result, file.name || 'image.png', file.type || 'image/png');
        this.ngZone.run(() => {
          if (!image) {
            error = 'Failed to read image';
          } else if (image.size > MAX_IMAGE_BYTES) {
            error = 'Each image must be 5 MB or smaller';
          } else {
            accepted.push({
              base64_data: image.dataUrl,
              content_type: image.contentType,
              filename: image.fileName,
            });
          }
          pending -= 1;
          if (pending === 0) this.commitSelected(accepted, error);
        });
      };
      reader.onerror = () => {
        this.ngZone.run(() => {
          error = 'Failed to read image';
          pending -= 1;
          if (pending === 0) this.commitSelected(accepted, error);
        });
      };
      reader.readAsDataURL(file);
    }

    if (pending === 0) this.commitSelected(accepted, error);
  }

  removeDocument(index: number): void {
    if (this.pickerDisabled()) return;
    const next = this.documents().filter((_, itemIndex) => itemIndex !== index);
    this.documents.set(next);
    this.publish(next);
  }

  canDeleteExistingImage(imageItem: MultipleImageItem): boolean {
    return this.allowExistingDelete() && this.toPositiveAttachmentId(imageItem.attachment_id) !== null;
  }

  isDeletingExistingImage(imageItem: MultipleImageItem): boolean {
    const attachmentId = this.toPositiveAttachmentId(imageItem.attachment_id);
    return attachmentId !== null && this.deletingAttachmentId() === attachmentId;
  }

  isExistingDeleteDisabled(): boolean {
    return this.pickerDisabled() || this.deletingAttachmentId() !== null;
  }

  requestExistingDelete(event: Event, imageItem: MultipleImageItem): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.canDeleteExistingImage(imageItem) || this.isExistingDeleteDisabled()) return;
    this.existingImageDelete.emit(imageItem);
  }

  private toPositiveAttachmentId(value: unknown): number | null {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }

  private commitSelected(accepted: LogoDocument[], error: string | null): void {
    this.errorMessage.set(error);
    if (!accepted.length) {
      this.cdr.markForCheck();
      return;
    }

    this.filesAdded.emit(accepted);
    if (this.retainSelection()) {
      const next = [...this.documents(), ...accepted];
      this.documents.set(next);
      this.publish(next);
    }
    this.cdr.markForCheck();
  }

  private publish(value: LogoDocument[]): void {
    this.onChange(value);
    this.onTouched();
    this.imagesChange.emit(value);
    this.ngControl?.control?.markAsDirty();
  }
}
