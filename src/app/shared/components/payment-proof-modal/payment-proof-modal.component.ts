import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnInit, Output, computed, inject, signal } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../core/services/toast.service';
import { MAX_IMAGE_BYTES, compressImage } from '../../utils/image.util';

export interface PaymentProofChangeResult {
  changed: boolean;
  base64: string | null;
  fileName: string;
  file?: File | null;
}

@Component({
  selector: 'app-payment-proof-modal',
  templateUrl: './payment-proof-modal.component.html',
  styleUrl: './payment-proof-modal.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentProofModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly toastService = inject(ToastService);

  @Input() proofUrl: string | null = null;
  @Input() fileName: string = '';
  @Input() title: string = 'Payment Proof';
  @Input() canChange: boolean = false;

  @Output() readonly proofChanged = new EventEmitter<PaymentProofChangeResult>();

  readonly currentProofUrl = signal<string>('');
  readonly currentFileName = signal<string>('');
  readonly hasChanged = signal<boolean>(false);
  readonly newBase64 = signal<string | null>(null);
  readonly newFile = signal<File | null>(null);

  readonly isPdf = computed(() => {
    const url = this.currentProofUrl() || '';
    const name = (this.currentFileName() || '').toLowerCase();
    if (name.endsWith('.pdf')) return true;
    if (url.includes('application/pdf')) return true;
    if (url.startsWith('JVBERi0') || url.startsWith('data:application/pdf')) return true;
    return false;
  });

  readonly displayUrl = computed(() => {
    const raw = this.currentProofUrl();
    if (!raw) return '';
    if (
      raw.startsWith('http://') ||
      raw.startsWith('https://') ||
      raw.startsWith('/') ||
      raw.startsWith('data:')
    ) {
      return raw;
    }
    if (raw.startsWith('JVBERi0')) return `data:application/pdf;base64,${raw}`;
    if (raw.startsWith('iVBORw0KGgo')) return `data:image/png;base64,${raw}`;
    if (raw.startsWith('UklGR')) return `data:image/webp;base64,${raw}`;
    return `data:image/jpeg;base64,${raw}`;
  });

  ngOnInit(): void {
    if (this.proofUrl) {
      this.currentProofUrl.set(this.proofUrl);
    }
    if (this.fileName) {
      this.currentFileName.set(this.fileName);
    }
  }

  onProofImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img) img.style.display = 'none';
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      let result = reader.result as string;
      let fileName = file.name;
      if (file.type.startsWith('image/')) {
        const image = await compressImage(result, file.name, file.type);
        if (!image) {
          input.value = '';
          this.toastService.error('Failed to read payment proof file');
          return;
        }
        if (image.size > MAX_IMAGE_BYTES) {
          input.value = '';
          this.toastService.error('Image must be 5 MB or smaller');
          return;
        }
        result = image.dataUrl;
        fileName = image.fileName;
      }

      const base64 = this.toBase64Payload(result);
      if (!base64) {
        this.toastService.error('Failed to convert payment proof to base64');
        input.value = '';
        return;
      }

      this.currentProofUrl.set(result);
      this.currentFileName.set(fileName);
      this.hasChanged.set(true);
      this.newBase64.set(base64);
      this.newFile.set(file);

      this.proofChanged.emit({
        changed: true,
        base64,
        fileName,
        file,
      });

      this.toastService.success('Payment proof updated');
      input.value = '';
    };

    reader.onerror = () => {
      input.value = '';
      this.toastService.error('Failed to read payment proof file');
    };

    reader.readAsDataURL(file);
  }

  onClose(): void {
    if (this.hasChanged()) {
      this.activeModal.close({
        changed: true,
        base64: this.newBase64(),
        fileName: this.currentFileName(),
        file: this.newFile(),
      });
    } else {
      this.activeModal.close(null);
    }
  }

  onDismiss(): void {
    this.onClose();
  }

  private toBase64Payload(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    const text = String(value).trim();
    if (!text) return null;
    const commaIndex = text.indexOf(',');
    if (text.startsWith('data:') && commaIndex >= 0) {
      const raw = text.slice(commaIndex + 1).trim();
      return raw.length > 0 ? raw : null;
    }
    return text;
  }
}
