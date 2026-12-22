import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
  DeleteInvoiceReminderTemplateRequest,
  GetAdminEmailTemplateRequest,
  GetInvoiceReminderTemplateRequest,
  GetInvoiceReminderTemplateResponse,
  GetInvoiceReminderTemplatesRequest,
  GetInvoiceReminderTemplatesResponse,
  GetAdminEmailTemplateResponse,
  GetAdminPreparedEmailRequest,
  GetAdminPreparedPaymentEmailRequest,
  GetClientEmailTemplateRequest,
  GetPreparedEmailRequest,
  GetPreparedEmailResponse,
  GetPreparedPaymentEmailRequest,
  PreviewEmailReportRequest,
  SaveAdminEmailTemplateRequest,
  SaveAdminEmailTemplateResponse,
  SaveOwnerDefaultEmailTemplateRequest,
  SendAdminPreparedEmailRequest,
  SendAdminPreparedPaymentEmailRequest,
  SendClientOverdueStatementEmailRequest,
  SendInvoiceBillEmailRequest,
  SendInvoiceBillEmailResponse,
  SendPaymentEmailRequest,
  SendPreparedMessageRequest,
  SendPreparedPaymentMessageRequest,
  SaveInvoiceReminderTemplateRequest,
  SaveInvoiceReminderTemplateResponse,
} from './email-templates.model';

@Injectable({
  providedIn: 'root',
})
export class EmailTemplatesService {
  private readonly http = inject(HttpClient);

  getAdminEmailTemplate(data: GetAdminEmailTemplateRequest): Observable<GetAdminEmailTemplateResponse> {
    return this.http.post<GetAdminEmailTemplateResponse>(
      `${environment.endpointUrl}get-admin-email-template`,
      data,
    );
  }

  getClientEmailTemplate(data: GetClientEmailTemplateRequest): Observable<GetAdminEmailTemplateResponse> {
    return this.http.post<GetAdminEmailTemplateResponse>(
      `${environment.endpointUrl}get-client-email-template`,
      data,
    );
  }

  saveAdminEmailTemplate(data: SaveAdminEmailTemplateRequest): Observable<SaveAdminEmailTemplateResponse> {
    return this.http.post<SaveAdminEmailTemplateResponse>(
      `${environment.endpointUrl}save-admin-email-template`,
      data,
    );
  }

  getInvoiceReminderTemplates(
    data: GetInvoiceReminderTemplatesRequest,
  ): Observable<GetInvoiceReminderTemplatesResponse> {
    return this.http.post<GetInvoiceReminderTemplatesResponse>(
      `${environment.endpointUrl}get-invoice-reminder-templates`,
      data,
    );
  }

  getInvoiceReminderTemplate(
    data: GetInvoiceReminderTemplateRequest,
  ): Observable<GetInvoiceReminderTemplateResponse> {
    return this.http.post<GetInvoiceReminderTemplateResponse>(
      `${environment.endpointUrl}get-invoice-reminder-template`,
      data,
    );
  }

  saveInvoiceReminderTemplate(
    data: SaveInvoiceReminderTemplateRequest,
  ): Observable<SaveInvoiceReminderTemplateResponse> {
    return this.http.post<SaveInvoiceReminderTemplateResponse>(
      `${environment.endpointUrl}save-invoice-reminder-template`,
      data,
    );
  }

  deleteInvoiceReminderTemplate(
    data: DeleteInvoiceReminderTemplateRequest,
  ): Observable<SaveInvoiceReminderTemplateResponse> {
    return this.http.post<SaveInvoiceReminderTemplateResponse>(
      `${environment.endpointUrl}delete-invoice-reminder-template`,
      data,
    );
  }

  getPreparedEmail(data: GetPreparedEmailRequest): Observable<GetPreparedEmailResponse> {
    return this.http.post<GetPreparedEmailResponse>(
      `${environment.endpointUrl}get-prepared-email`,
      data,
    );
  }

  getPreparedPaymentEmail(data: GetPreparedPaymentEmailRequest): Observable<GetPreparedEmailResponse> {
    return this.http.post<GetPreparedEmailResponse>(
      `${environment.endpointUrl}get-prepared-payment-email`,
      data,
    );
  }

  getAdminPreparedEmail(data: GetAdminPreparedEmailRequest): Observable<GetPreparedEmailResponse> {
    return this.http.post<GetPreparedEmailResponse>(
      `${environment.endpointUrl}get-admin-prepared-email`,
      data,
    );
  }

  getAdminPreparedPaymentEmail(data: GetAdminPreparedPaymentEmailRequest): Observable<GetPreparedEmailResponse> {
    return this.http.post<GetPreparedEmailResponse>(
      `${environment.endpointUrl}get-admin-prepared-payment-email`,
      data,
    );
  }

  saveOwnerDefaultEmailTemplate(data: SaveOwnerDefaultEmailTemplateRequest): Observable<any> {
    return this.http.post<any>(
      `${environment.endpointUrl}save-owner-default-email-template`,
      data,
    );
  }

  sendPreparedEmail(data: SendInvoiceBillEmailRequest): Observable<SendInvoiceBillEmailResponse> {
    return this.http.post<SendInvoiceBillEmailResponse>(
      `${environment.endpointUrl}send-prepared-email`,
      data,
    );
  }

  sendClientOverdueStatementEmail(
    data: SendClientOverdueStatementEmailRequest,
  ): Observable<SendInvoiceBillEmailResponse> {
    return this.http.post<SendInvoiceBillEmailResponse>(
      `${environment.endpointUrl}send-client-overdue-statement-email`,
      data,
    );
  }

  sendPreparedPaymentEmail(data: SendPaymentEmailRequest): Observable<SendInvoiceBillEmailResponse> {
    return this.http.post<SendInvoiceBillEmailResponse>(
      `${environment.endpointUrl}send-prepared-payment-email`,
      data,
    );
  }

  sendAdminPreparedEmail(data: SendAdminPreparedEmailRequest): Observable<SendInvoiceBillEmailResponse> {
    return this.http.post<SendInvoiceBillEmailResponse>(
      `${environment.endpointUrl}admin-send-prepared-email`,
      data,
    );
  }

  sendAdminPreparedPaymentEmail(data: SendAdminPreparedPaymentEmailRequest): Observable<SendInvoiceBillEmailResponse> {
    return this.http.post<SendInvoiceBillEmailResponse>(
      `${environment.endpointUrl}admin-send-prepared-payment-email`,
      data,
    );
  }

  sendPreparedMessage(data: SendPreparedMessageRequest): Observable<SendInvoiceBillEmailResponse> {
    return this.http.post<SendInvoiceBillEmailResponse>(
      `${environment.endpointUrl}send-prepared-message`,
      data,
    );
  }

  sendPreparedPaymentMessage(data: SendPreparedPaymentMessageRequest): Observable<SendInvoiceBillEmailResponse> {
    return this.http.post<SendInvoiceBillEmailResponse>(
      `${environment.endpointUrl}send-prepared-payment-message`,
      data,
    );
  }

  printAdminAccountMovePdf(moveId: number): Observable<Blob> {
    return this.http.post(
      `${environment.endpointUrl}print-admin-account-move-pdf`,
      { move_id: moveId },
      { responseType: 'blob' },
    );
  }

  printAdminPaymentPdf(paymentId: number): Observable<Blob> {
    return this.http.post(
      `${environment.endpointUrl}print-admin-payment-pdf`,
      { payment_id: paymentId },
      { responseType: 'blob' },
    );
  }

  printAdminPartnerLedgerReport(data: {
    partner_id: number;
    start_date?: string | null;
    end_date?: string | null;
  }): Observable<Blob> {
    return this.http.post(
      `${environment.endpointUrl}print-admin-partner-ledger-report`,
      data,
      { responseType: 'blob' },
    );
  }

  previewReportPdf(data: PreviewEmailReportRequest): Observable<Blob> {
    return this.http.post(
      `${environment.endpointUrl}preview-email-report-pdf`,
      data,
      { responseType: 'blob' },
    );
  }

  getPartnerLedger(data: any): Observable<any> {
    return this.http.post<any>(
      `${environment.endpointUrl}get-partner-ledger`,
      data,
    );
  }

  printAccountMovePdf(moveId: number): Observable<Blob> {
    return this.http.post(
      `${environment.endpointUrl}print-account-move-pdf`,
      { move_id: moveId },
      { responseType: 'blob' },
    );
  }

  printPaymentPdf(paymentId: number): Observable<Blob> {
    return this.http.post(
      `${environment.endpointUrl}print-payment-pdf`,
      { payment_id: paymentId },
      { responseType: 'blob' },
    );
  }

  printPartnerLedgerPdf(data: {
    move_id: number;
    user_id?: number | null;
    start_date?: string | null;
    end_date?: string | null;
  }): Observable<Blob> {
    return this.http.post(
      `${environment.endpointUrl}print-partner-ledger-pdf`,
      data,
      { responseType: 'blob' },
    );
  }
}
