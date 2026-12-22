import { HttpClient } from '@angular/common/http';
import { Injectable, WritableSignal, inject } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LogoDocument } from '../components/logo-upload/logo-upload.model';
import { MultipleImageItem } from '../components/multiple-image-upload/multiple-image-upload.model';

export interface PaymentImageItem {
  attachment_id?: number | null;
  url: string;
  filename?: string | null;
}

export interface PaymentImageMutationResponse {
  code: number;
  status: boolean;
  message?: string;
  attachment_id?: number;
  url?: string;
  filename?: string;
}

export interface PaymentImageActionContext {
  paymentId: number;
  isUploading: WritableSignal<boolean>;
  deletingAttachmentId: WritableSignal<number | null>;
  canModify: boolean;
  getImages: () => PaymentImageItem[];
  setImages: (images: PaymentImageItem[]) => void;
  onSuccess: (message: string) => void;
  onError: (error: unknown, fallback: string) => void;
}

@Injectable({
  providedIn: 'root',
})
export class PaymentImagesService {
  private readonly http = inject(HttpClient);

  addClientAccountPaymentImage(
    paymentId: number,
    document: LogoDocument,
  ): Observable<PaymentImageMutationResponse> {
    return this.http.post<PaymentImageMutationResponse>(
      `${environment.endpointUrl}client-add-account-payment-image`,
      {
        payment_id: paymentId,
        base64_data: document.base64_data,
        filename: document.filename,
        content_type: document.content_type,
      },
    );
  }

  deleteClientAccountPaymentImage(
    paymentId: number,
    attachmentId: number,
  ): Observable<PaymentImageMutationResponse> {
    return this.http.post<PaymentImageMutationResponse>(
      `${environment.endpointUrl}client-delete-account-payment-image`,
      {
        payment_id: paymentId,
        attachment_id: attachmentId,
      },
    );
  }

  toMultipleImageItems(images: PaymentImageItem[] | null | undefined): MultipleImageItem[] {
    return (images ?? [])
      .filter((img) => Boolean(img?.url))
      .map((img, index) => ({
        attachment_id: img.attachment_id ?? null,
        src: img.url,
        href: img.url,
        alt: img.filename || `Payment image ${index + 1}`,
      }));
  }

  mapPaymentImageItems(source: unknown): MultipleImageItem[] {
    if (!source || typeof source !== 'object') return [];
    const rawImages = (source as { images?: PaymentImageItem[] | null }).images;
    return this.toMultipleImageItems(rawImages);
  }

  async handlePaymentImagesUpload(
    documents: LogoDocument[],
    context: PaymentImageActionContext,
  ): Promise<void> {
    if (!context.canModify || !Number.isFinite(context.paymentId) || context.paymentId <= 0 || !documents.length) {
      return;
    }

    context.isUploading.set(true);
    let currentImages = [...context.getImages()];
    let uploadedCount = 0;

    try {
      for (const doc of documents) {
        const res = await firstValueFrom(this.addClientAccountPaymentImage(context.paymentId, doc));
        if (res?.status === false) {
          context.onError(new Error(res.message || 'Failed to upload image'), 'Failed to upload image');
          continue;
        }
        if (res?.url) {
          currentImages = [
            ...currentImages,
            {
              attachment_id: res.attachment_id ?? null,
              url: res.url,
              filename: res.filename ?? doc.filename,
            },
          ];
          context.setImages(currentImages);
          uploadedCount++;
        }
      }
      if (uploadedCount > 0) {
        context.onSuccess(uploadedCount === 1 ? 'Image uploaded successfully' : `${uploadedCount} images uploaded successfully`);
      }
    } catch (error) {
      context.onError(error, 'Failed to upload payment image');
    } finally {
      context.isUploading.set(false);
    }
  }

  async handlePaymentImageDelete(
    imageItem: MultipleImageItem,
    context: PaymentImageActionContext,
  ): Promise<void> {
    const attachmentId = Number(imageItem.attachment_id);
    if (!context.canModify || !Number.isFinite(context.paymentId) || context.paymentId <= 0 || !Number.isFinite(attachmentId) || attachmentId <= 0) {
      return;
    }

    context.deletingAttachmentId.set(attachmentId);
    try {
      const res = await firstValueFrom(
        this.deleteClientAccountPaymentImage(context.paymentId, attachmentId),
      );
      if (res?.status === false) {
        context.onError(new Error(res.message || 'Failed to delete image'), 'Failed to delete image');
        return;
      }
      const nextImages = context
        .getImages()
        .filter((img) => Number(img.attachment_id) !== attachmentId);
      context.setImages(nextImages);
      context.onSuccess(res?.message || 'Image deleted successfully');
    } catch (error) {
      context.onError(error, 'Failed to delete payment image');
    } finally {
      context.deletingAttachmentId.set(null);
    }
  }
}
