import { HttpClient } from '@angular/common/http';
import { Injectable, WritableSignal, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../../../../../../../../../environments/environment';
import { LogoDocument } from '../../../../../../../../../shared/components/logo-upload/logo-upload.model';
import { MultipleImageItem } from '../../../../../../../../../shared/components/multiple-image-upload/multiple-image-upload.model';
import {
  ConfirmClientAccountMoveRequest,
  ConfirmClientAccountMoveResponse,
  ResetClientAccountMoveToDraftRequest,
  ResetClientAccountMoveToDraftResponse,
  CreateClientAccountMovePaymentRelRequest,
  CreateClientAccountMovePaymentRelResponse,
  CreateClientAccountMoveRequest,
  CreateClientAccountMoveResponse,
  CreateClientAccountPaymentRequest,
  CreateClientAccountPaymentResponse,
  DeleteClientAccountMovePaymentRelResponse,
  DeleteClientAccountMoveResponse,
  GetClientAccountMoveFormResponse,
  GetClientAccountMoveListRequest,
  GetClientAccountMoveListResponse,
  GetClientAvailablePaymentsForInvoiceRequest,
  GetClientAvailablePaymentsForInvoiceResponse,
  GetClientInvoiceProductsResponse,
  GetClientTaxDropdownListResponse,
  GetFuelStationCustomersResponse,
  GetFuelstationUsersDropdownResponse,
  GetFuelInvoiceTypeDropdownResponse,
  GetInvoiceNozzleDropdownRequest,
  GetInvoiceNozzleDropdownResponse,
  GetMobileUserDueAmountRequest,
  GetMobileUserDueAmountResponse,
  UpdateClientAccountMoveRequest,
  UpdateClientAccountMoveResponse,
  ClientRegisterPaymentRequest,
  ClientRegisterPaymentResponse,
  CreateClientAccountMoveFileResponse,
  CreateClientAccountMoveFileRequest,
  DeleteClientAccountMoveImageRequest,
  DeleteClientAccountMoveImageResponse,
  ShiftDebitInvoiceImage,
  GetCustomerVehicleDropdownRequest,
  GetCustomerVehicleDropdownResponse,
} from './shift-debit-invoices-tab.model';

export interface AccountMoveImageActionContext {
  moveId: number | null | undefined;
  isUploading: WritableSignal<boolean>;
  deletingAttachmentId: WritableSignal<number | null>;
  canModify?: boolean;
  getImages: () => readonly ShiftDebitInvoiceImage[];
  setImages: (images: ShiftDebitInvoiceImage[]) => void;
  onSuccess: (message: string) => void;
  onError: (error: unknown, fallbackMessage: string) => void;
}

@Injectable({
  providedIn: 'root',
})
export class ShiftDebitInvoicesTabService {
  private readonly http = inject(HttpClient);

  getClientAccountMoveList(
    request: GetClientAccountMoveListRequest,
  ): Observable<GetClientAccountMoveListResponse> {
    return this.http.post<GetClientAccountMoveListResponse>(
      `${environment.endpointUrl}get-client-account-move-list`,
      request,
    );
  }

  getClientAccountMoveForm(recordId: number): Observable<GetClientAccountMoveFormResponse> {
    return this.http.get<GetClientAccountMoveFormResponse>(
      `${environment.endpointUrl}get-client-account-move-form/${recordId}`,
    );
  }

  createClientAccountMove(
    request: CreateClientAccountMoveRequest,
  ): Observable<CreateClientAccountMoveResponse> {
    return this.http.post<CreateClientAccountMoveResponse>(
      `${environment.endpointUrl}create-client-account-move`,
      request,
    );
  }

  createClientAccountMoveFile(
    request: CreateClientAccountMoveFileRequest,
  ): Observable<CreateClientAccountMoveFileResponse> {
    return this.http.post<CreateClientAccountMoveFileResponse>(
      `${environment.endpointUrl}client-add-account-move-image/${request.move_id}`,
      request,
    );
  }

  deleteClientAccountMoveFile(
    request: DeleteClientAccountMoveImageRequest,
  ): Observable<DeleteClientAccountMoveImageResponse> {
    return this.http.post<DeleteClientAccountMoveImageResponse>(
      `${environment.endpointUrl}client-delete-account-move-image`,
      request,
    );
  }

  getValidAttachmentId(imageItem: MultipleImageItem): number | null {
    return this.toImageId(imageItem.attachment_id);
  }

  removeImageByAttachmentId<T extends { attachment_id?: number | null }>(
    images: readonly T[],
    attachmentId: number,
  ): T[] {
    return images.filter((image) => this.toImageId(image.attachment_id) !== attachmentId);
  }

  async uploadAccountMoveImages(
    moveId: number,
    documents: readonly LogoDocument[],
    initialImages: readonly ShiftDebitInvoiceImage[],
    onImagesChange: (images: ShiftDebitInvoiceImage[]) => void,
  ): Promise<void> {
    let currentImages = [...initialImages];
    let uploadedCount = 0;

    try {
      for (const document of documents) {
        const response = await firstValueFrom(
          this.createClientAccountMoveFile({ ...document, move_id: moveId }),
        );
        if (response.status === false) {
          throw new Error(response.message?.trim() || 'Failed to upload invoice image');
        }
        uploadedCount += 1;
        currentImages = [
          ...currentImages,
          {
            attachment_id: null,
            url: document.base64_data,
            filename: document.filename,
            content_type: document.content_type,
          },
        ];
        onImagesChange(currentImages);
      }
    } finally {
      // client-add-account-move-image omits attachment_id; reload the form to hydrate IDs for immediate deletion.
      if (uploadedCount > 0) {
        try {
          const formResponse = await firstValueFrom(this.getClientAccountMoveForm(moveId));
          if (formResponse.status !== false) {
            const refreshedImages = this.mapAccountMoveImages(formResponse);
            if (refreshedImages.length > 0) {
              onImagesChange(refreshedImages);
            }
          }
        } catch {
          // Keep optimistic preview images if refreshing the form fails after upload.
        }
      }
    }
  }

  async deleteAccountMoveImage(moveId: number, attachmentId: number): Promise<string> {
    const response = await firstValueFrom(
      this.deleteClientAccountMoveFile({ move_id: moveId, attachment_id: attachmentId }),
    );
    if (response.status === false) {
      throw new Error(response.message?.trim() || 'Failed to delete invoice image');
    }
    return response.message?.trim() || 'Image deleted successfully';
  }

  async handleInvoiceImagesUpload(
    documents: readonly LogoDocument[],
    context: AccountMoveImageActionContext,
  ): Promise<void> {
    const moveId = Number(context.moveId);
    if (
      !Number.isFinite(moveId) ||
      moveId <= 0 ||
      !documents.length ||
      context.canModify === false ||
      context.isUploading() ||
      context.deletingAttachmentId() !== null
    ) {
      return;
    }

    context.isUploading.set(true);
    try {
      await this.uploadAccountMoveImages(moveId, documents, context.getImages(), context.setImages);
      context.onSuccess('Image uploaded successfully');
    } catch (error) {
      context.onError(error, 'Failed to upload invoice image');
    } finally {
      context.isUploading.set(false);
    }
  }

  async handleInvoiceImageDelete(
    imageItem: MultipleImageItem,
    context: AccountMoveImageActionContext,
  ): Promise<void> {
    const moveId = Number(context.moveId);
    const attachmentId = this.getValidAttachmentId(imageItem);
    if (
      !Number.isFinite(moveId) ||
      moveId <= 0 ||
      !attachmentId ||
      context.canModify === false ||
      context.isUploading() ||
      context.deletingAttachmentId() !== null
    ) {
      return;
    }

    context.deletingAttachmentId.set(attachmentId);
    try {
      const message = await this.deleteAccountMoveImage(moveId, attachmentId);
      context.setImages(this.removeImageByAttachmentId(context.getImages(), attachmentId));
      context.onSuccess(message);
    } catch (error) {
      context.onError(error, 'Failed to delete invoice image');
    } finally {
      context.deletingAttachmentId.set(null);
    }
  }

  mapAccountMoveImages(source: unknown): ShiftDebitInvoiceImage[] {
    return this.normalizeAccountMoveImages(source);
  }

  toMultipleImageItems(
    images: readonly ShiftDebitInvoiceImage[],
    fallbackAltPrefix = 'Invoice image',
  ): MultipleImageItem[] {
    return images
      .map((imageItem, imageIndex): MultipleImageItem | null => {
        const src = this.imageSource(imageItem as unknown as Record<string, unknown>);
        if (!src) return null;
        return {
          attachment_id: this.toImageId(imageItem.attachment_id),
          src,
          href: src,
          alt:
            this.imageText(imageItem.filename) ||
            this.imageText(imageItem.name) ||
            `${fallbackAltPrefix} ${imageIndex + 1}`,
        };
      })
      .filter((imageItem): imageItem is MultipleImageItem => imageItem !== null);
  }

  mapAccountMoveImageItems(
    source: unknown,
    fallbackAltPrefix = 'Invoice image',
  ): MultipleImageItem[] {
    return this.toMultipleImageItems(this.normalizeAccountMoveImages(source), fallbackAltPrefix);
  }

  updateClientAccountMove(
    request: UpdateClientAccountMoveRequest,
  ): Observable<UpdateClientAccountMoveResponse> {
    return this.http.post<UpdateClientAccountMoveResponse>(
      `${environment.endpointUrl}update-client-account-move`,
      request,
    );
  }

  updateClientAccountMoveV2(
    request: UpdateClientAccountMoveRequest,
  ): Observable<UpdateClientAccountMoveResponse> {
    return this.http.post<UpdateClientAccountMoveResponse>(
      `${environment.endpointUrl}update-client-account-move-v2`,
      request,
    );
  }

  confirmClientAccountMove(
    request: ConfirmClientAccountMoveRequest,
  ): Observable<ConfirmClientAccountMoveResponse> {
    const moveId = request.move_id ?? request.id;
    return this.http.post<ConfirmClientAccountMoveResponse>(
      `${environment.endpointUrl}confirm-client-account-move`,
      {
        ...request,
        id: moveId,
        move_id: moveId,
      },
    );
  }

  resetClientAccountMoveToDraft(
    request: ResetClientAccountMoveToDraftRequest,
  ): Observable<ResetClientAccountMoveToDraftResponse> {
    return this.http.post<ResetClientAccountMoveToDraftResponse>(
      `${environment.endpointUrl}reset-client-account-move-to-draft`,
      request,
    );
  }

  deleteClientAccountMove(recordId: number): Observable<DeleteClientAccountMoveResponse> {
    return this.http.get<DeleteClientAccountMoveResponse>(
      `${environment.endpointUrl}delete-client-account-move/${recordId}`,
    );
  }

  getFuelStationCustomers(): Observable<GetFuelStationCustomersResponse> {
    return this.http.get<GetFuelStationCustomersResponse>(
      `${environment.endpointUrl}get-fuel-station-customers`,
    );
  }

  getMobileUserDueAmount(
    request: GetMobileUserDueAmountRequest,
  ): Observable<GetMobileUserDueAmountResponse> {
    return this.http.post<GetMobileUserDueAmountResponse>(
      `${environment.endpointUrl}get-mobile-user-due-amount`,
      request,
    );
  }

  getFuelstationUsersDropdown(): Observable<GetFuelstationUsersDropdownResponse> {
    return this.http.get<GetFuelstationUsersDropdownResponse>(
      `${environment.endpointUrl}get-industry-users-dropdown`,
    );
  }

  getFuelInvoiceTypeDropdown(): Observable<GetFuelInvoiceTypeDropdownResponse> {
    return this.http.get<GetFuelInvoiceTypeDropdownResponse>(
      `${environment.endpointUrl}get-account-move-fuel-invoice-type-master-dropdown`,
    );
  }

  getClientInvoiceProducts(type?: 'sales' | 'bill' | null): Observable<GetClientInvoiceProductsResponse> {
    return this.http.post<GetClientInvoiceProductsResponse>(
      `${environment.endpointUrl}get-client-invoice-products`,
      { type: type ?? null },
    );
  }

  getInvoiceNozzleDropdown(
    request: GetInvoiceNozzleDropdownRequest,
  ): Observable<GetInvoiceNozzleDropdownResponse> {
    return this.http.post<GetInvoiceNozzleDropdownResponse>(
      `${environment.endpointUrl}get-invoice-nozzle-dropdown`,
      request,
    );
  }

  getClientTaxDropdownList(type?: 'sales' | 'bills' | null): Observable<GetClientTaxDropdownListResponse> {
    return this.http.post<GetClientTaxDropdownListResponse>(
      `${environment.endpointUrl}get-client-tax-dropdown-list`,
      type ? { type } : {},
    );
  }

  getClientAvailablePaymentsForInvoice(
    request: GetClientAvailablePaymentsForInvoiceRequest,
  ): Observable<GetClientAvailablePaymentsForInvoiceResponse> {
    return this.http.post<GetClientAvailablePaymentsForInvoiceResponse>(
      `${environment.endpointUrl}get-client-available-payments-for-invoice`,
      request,
    );
  }

  createClientAccountMovePaymentRel(
    request: CreateClientAccountMovePaymentRelRequest,
  ): Observable<CreateClientAccountMovePaymentRelResponse> {
    return this.http.post<CreateClientAccountMovePaymentRelResponse>(
      `${environment.endpointUrl}create-client-account-move-payment-rel`,
      request,
    );
  }

  deleteClientAccountMovePaymentRel(
    recordId: number,
  ): Observable<DeleteClientAccountMovePaymentRelResponse> {
    return this.http.get<DeleteClientAccountMovePaymentRelResponse>(
      `${environment.endpointUrl}delete-client-account-move-payment-rel/${recordId}`,
    );
  }

  createClientAccountPayment(
    request: CreateClientAccountPaymentRequest,
  ): Observable<CreateClientAccountPaymentResponse> {
    return this.http.post<CreateClientAccountPaymentResponse>(
      `${environment.endpointUrl}create-client-account-payment`,
      request,
    );
  }

  clientRegisterPayment(
    request: ClientRegisterPaymentRequest,
  ): Observable<ClientRegisterPaymentResponse> {
    return this.http.post<ClientRegisterPaymentResponse>(
      `${environment.endpointUrl}client-register-payment`,
      request,
    );
  }

  private normalizeAccountMoveImages(response: unknown): ShiftDebitInvoiceImage[] {
    return this.extractImageList(response)
      .map((imageItem): ShiftDebitInvoiceImage | null => {
        if (typeof imageItem === 'string') {
          const url = imageItem.trim();
          return url ? { attachment_id: null, url } : null;
        }
        if (!imageItem || typeof imageItem !== 'object') return null;
        const record = imageItem as Record<string, unknown>;
        const url = this.imageSource(record);
        if (!url) return null;
        return {
          attachment_id: this.toImageId(record['attachment_id'] ?? record['id']),
          url,
          filename: this.imageText(record['filename']),
          name: this.imageText(record['name']),
          content_type: this.imageText(record['content_type']),
          base64_data: this.imageText(record['base64_data']),
        };
      })
      .filter((imageItem): imageItem is ShiftDebitInvoiceImage => imageItem !== null);
  }

  private extractImageList(source: unknown, depth = 0): unknown[] {
    if (Array.isArray(source)) return source;
    if (!source || typeof source !== 'object' || depth > 3) return [];
    const record = source as Record<string, unknown>;
    for (const key of ['images', 'files', 'attachments', 'image_urls']) {
      if (Array.isArray(record[key])) return record[key];
    }
    if ('data' in record) {
      const nested = this.extractImageList(record['data'], depth + 1);
      if (nested.length) return nested;
    }
    return [];
  }

  private imageSource(imageItem: Record<string, unknown>): string | null {
    const url =
      this.imageText(imageItem['url']) ||
      this.imageText(imageItem['image_url']) ||
      this.imageText(imageItem['file_url']);
    if (url) return url;
    const base64 = this.imageText(imageItem['base64_data']);
    if (!base64) return null;
    if (base64.startsWith('data:') || base64.startsWith('http')) return base64;
    const contentType = this.imageText(imageItem['content_type']) || 'image/png';
    return `data:${contentType};base64,${base64}`;
  }

  private imageText(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    const text = String(value).trim();
    return text.length ? text : null;
  }

  private toImageId(value: unknown): number | null {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  getCustomerVehicleDropdown(
    customerId: number,
  ): Observable<GetCustomerVehicleDropdownResponse> {
    const request: GetCustomerVehicleDropdownRequest = { customer_id: customerId };
    return this.http.post<GetCustomerVehicleDropdownResponse>(
      `${environment.endpointUrl}get-customer-vehicle-dropdown`,
      request,
    );
  }
}
