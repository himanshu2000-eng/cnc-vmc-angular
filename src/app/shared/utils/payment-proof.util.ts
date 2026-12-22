import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import {
  PaymentProofChangeResult,
  PaymentProofModalComponent,
} from '../components/payment-proof-modal/payment-proof-modal.component';
import { MAX_IMAGE_BYTES, compressImage } from './image.util';

export interface PaymentMethodOption {
  id: number;
  name: string;
  type?: string | null;
  type_code?: string | null;
  is_cash?: boolean;
}

export interface PaymentMethodEntryState {
  amount: number | null;
  historyId?: number | null;
  proofBase64: string | null;
  proofFileName: string;
}

export interface PaymentProofReadResult {
  ok: boolean;
  base64?: string;
  fileName?: string;
  error?: string;
}

/** Returns true when the payment method represents cash. */
export function isCashPaymentMethod(pt: PaymentMethodOption | null | undefined): boolean {
  if (!pt) return false;
  const type = (pt.type || pt.type_code || (pt.is_cash ? 'cash' : '')).trim().toLowerCase();
  return type === 'cash' || String(pt.name || '').trim().toLowerCase() === 'cash';
}

/** Returns the FontAwesome icon class matching a payment method type. */
export function getPaymentMethodIcon(
  ptOrType: PaymentMethodOption | string | null | undefined,
): string {
  let type = '';
  if (typeof ptOrType === 'string') {
    type = ptOrType.trim().toLowerCase();
  } else if (ptOrType) {
    type = (ptOrType.type || ptOrType.type_code || (ptOrType.is_cash ? 'cash' : ''))
      .trim()
      .toLowerCase();
  }
  if (type === 'cash') return 'fa-solid fa-money-bill-wave';
  if (type === 'wallet') return 'fa-solid fa-wallet';
  return 'fa-solid fa-building-columns';
}

/** Strips any data-URI prefix and returns raw base64/URL payload or null. */
export function toBase64Payload(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text || text === 'null') return null;
  const commaIndex = text.indexOf(',');
  if (text.startsWith('data:') && commaIndex >= 0) {
    const raw = text.slice(commaIndex + 1).trim();
    return raw.length > 0 ? raw : null;
  }
  return text;
}

/** Converts a stored proof URL or raw base64 string into a browser-renderable URL. */
export function getProofPreviewUrl(proof: string | null | undefined): string {
  if (!proof) return '';
  if (
    proof.startsWith('http://') ||
    proof.startsWith('https://') ||
    proof.startsWith('/') ||
    proof.startsWith('data:')
  ) {
    return proof;
  }
  if (proof.startsWith('JVBERi0')) return `data:application/pdf;base64,${proof}`;
  if (proof.startsWith('iVBORw0KGgo')) return `data:image/png;base64,${proof}`;
  if (proof.startsWith('UklGR')) return `data:image/webp;base64,${proof}`;
  return `data:image/jpeg;base64,${proof}`;
}

/** Checks whether the payment proof payload or filename is a PDF document. */
export function isProofPdf(
  proof: string | null | undefined,
  fileName?: string | null,
): boolean {
  if (!proof) return false;
  if ((fileName ?? '').toLowerCase().endsWith('.pdf')) return true;
  return proof.includes('application/pdf') || proof.startsWith('JVBERi0');
}

/** Compresses image proofs and converts a selected file into a base64 payload. */
export function readPaymentProofFile(file: File): Promise<PaymentProofReadResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = async () => {
      let result = reader.result as string;
      let fileName = file.name;
      if (file.type.startsWith('image/')) {
        const image = await compressImage(result, file.name, file.type);
        if (!image) {
          resolve({ ok: false, error: 'Failed to read payment proof file' });
          return;
        }
        if (image.size > MAX_IMAGE_BYTES) {
          resolve({ ok: false, error: 'Image must be 5 MB or smaller' });
          return;
        }
        result = image.dataUrl;
        fileName = image.fileName;
      }

      const base64 = toBase64Payload(result);
      if (!base64) {
        resolve({ ok: false, error: 'Failed to convert payment proof to base64' });
        return;
      }
      resolve({ ok: true, base64, fileName });
    };
    reader.onerror = () => resolve({ ok: false, error: 'Failed to read payment proof file' });
    reader.readAsDataURL(file);
  });
}

/** Downloads a stored payment proof image or PDF in the browser. */
export function downloadPaymentProofFile(
  proof: string | null | undefined,
  fileName?: string | null,
): void {
  const url = getProofPreviewUrl(proof);
  if (!url) return;

  let targetName = fileName?.trim();
  if (!targetName) {
    targetName = isProofPdf(proof, fileName)
      ? `payment-proof-${Date.now()}.pdf`
      : `payment-proof-${Date.now()}.jpg`;
  }

  const triggerDownload = (href: string, openBlank = false) => {
    const link = document.createElement('a');
    link.href = href;
    if (openBlank) link.target = '_blank';
    link.download = targetName!;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (url.startsWith('data:')) {
    triggerDownload(url);
    return;
  }

  fetch(url)
    .then((res) => res.blob())
    .then((blob) => {
      const blobUrl = window.URL.createObjectURL(blob);
      triggerDownload(blobUrl);
      window.URL.revokeObjectURL(blobUrl);
    })
    .catch(() => triggerDownload(url, true));
}

/** Opens the shared payment proof modal and forwards proof updates to the caller. */
export function openPaymentProofPreviewModal(
  modalService: NgbModal,
  proof: string,
  fileName: string,
  onUpdate: (base64: string, fileName: string) => void,
  onClose?: () => void,
): void {
  const url = getProofPreviewUrl(proof);
  if (!url) return;

  const modalRef = modalService.open(PaymentProofModalComponent, {
    centered: true,
    backdrop: 'static',
    keyboard: true,
    windowClass: 'payment-proof-modal-window',
  });
  modalRef.componentInstance.proofUrl = url;
  modalRef.componentInstance.fileName = fileName?.trim() || 'Uploaded proof';
  modalRef.componentInstance.canChange = true;

  modalRef.componentInstance.proofChanged.subscribe((result: PaymentProofChangeResult) => {
    if (result.base64) {
      onUpdate(result.base64, result.fileName);
    }
  });

  modalRef.result
    .then((result: PaymentProofChangeResult | null) => {
      if (result?.changed && result.base64) {
        onUpdate(result.base64, result.fileName);
      }
      onClose?.();
    })
    .catch(() => {
      onClose?.();
    });
}
