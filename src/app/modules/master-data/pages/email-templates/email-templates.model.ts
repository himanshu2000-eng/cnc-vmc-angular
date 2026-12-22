export type EmailTemplateTab = 'invoice' | 'bill' | 'payment' | 'overdue';
export type EmailTemplateNav = EmailTemplateTab | 'reminders';
export type EmailTemplateScope = 'admin' | 'client';
export type EmailReminderDirection = 'before' | 'after';

export interface EmailTemplateVariable {
  key: string;
  label: string;
  group: string;
  sample?: string;
  value?: string;
}

export interface AdminEmailTemplateData {
  id: number;
  type: EmailTemplateTab;
  template_scope?: EmailTemplateScope;
  name: string;
  subject: string;
  body_html: string;
  attach_pdf?: boolean;
  is_customized?: boolean;
  available_variables?: EmailTemplateVariable[];
}

export interface GetAdminEmailTemplateRequest {
  type: EmailTemplateTab;
  template_scope: EmailTemplateScope;
}

export interface GetClientEmailTemplateRequest {
  type: EmailTemplateTab;
  industry_id?: number | null;
  force_system_default?: boolean;
}

export interface GetAdminEmailTemplateResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: AdminEmailTemplateData;
}

export interface SaveAdminEmailTemplateRequest {
  type: EmailTemplateTab;
  template_scope: EmailTemplateScope;
  subject: string;
  body_html: string;
  attach_pdf?: boolean;
}

export interface SaveAdminEmailTemplateResponse {
  code?: number;
  status?: boolean;
  message?: string;
  id?: number;
}

export interface GetPreparedEmailRequest {
  move_id: number;
  template_type: EmailTemplateTab;
  force_system_default?: boolean;
}

export interface GetAdminPreparedEmailRequest {
  move_id: number;
  template_type: EmailTemplateTab;
}

export interface GetAdminPreparedPaymentEmailRequest {
  payment_id: number;
}

export interface GetPreparedPaymentEmailRequest {
  payment_id: number;
  force_system_default?: boolean;
}

export interface PreparedEmailData {
  template_id?: number;
  template_name?: string;
  template_type?: EmailTemplateTab;
  recipient_email?: string;
  reply_to_email?: string;
  subject?: string;
  body_html?: string;
  attach_pdf?: boolean;
  is_customized?: boolean;
  fuel_station_name?: string;
  available_variables?: EmailTemplateVariable[];
}

export interface GetPreparedEmailResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: PreparedEmailData;
}

export interface SaveOwnerDefaultEmailTemplateRequest {
  template_type: EmailTemplateTab;
  industry_id?: number | null;
  subject: string;
  body_html: string;
  attach_pdf?: boolean;
}

export interface PreviewEmailReportRequest {
  move_id: number;
  report_type: 'invoice_pdf' | 'partner_ledger' | 'outstanding_summary';
  start_date?: string | null;
  end_date?: string | null;
}

export interface SendInvoiceBillEmailRequest {
  move_id: number;
  recipient_email: string;
  reply_to?: string | null;
  cc?: string | null;
  bcc?: string | null;
  subject: string;
  body_html: string;
  attach_pdf?: boolean;
  attached_reports?: string[];
  start_date?: string | null;
  end_date?: string | null;
  save_as_default?: boolean;
  template_type?: EmailTemplateTab;
  manual_attachments?: {
    filename: string;
    content_base64: string;
    content_type?: string;
  }[];
}

export interface SendClientOverdueStatementEmailRequest {
  partner_id: number;
  industry_id?: number | null;
  recipient_email: string;
  reply_to?: string | null;
  cc?: string | null;
  bcc?: string | null;
  subject: string;
  body_html: string;
  attach_pdf?: boolean;
  save_as_default?: boolean;
  manual_attachments?: {
    filename: string;
    content_base64: string;
    content_type?: string;
  }[];
}

export interface SendPaymentEmailRequest {
  payment_id: number;
  recipient_email: string;
  reply_to?: string | null;
  cc?: string | null;
  bcc?: string | null;
  subject: string;
  body_html: string;
  attach_pdf?: boolean;
  save_as_default?: boolean;
  manual_attachments?: {
    filename: string;
    content_base64: string;
    content_type?: string;
  }[];
}

export interface SendAdminPreparedEmailRequest {
  move_id: number;
  template_type: EmailTemplateTab;
  recipient_email: string;
  reply_to?: string | null;
  cc?: string | null;
  bcc?: string | null;
  subject: string;
  body_html: string;
  attach_pdf?: boolean;
  attached_reports?: string[];
  start_date?: string | null;
  end_date?: string | null;
  save_as_default?: boolean;
  manual_attachments?: {
    filename: string;
    content_base64: string;
    content_type?: string;
  }[];
}

export interface SendAdminPreparedPaymentEmailRequest {
  payment_id: number;
  recipient_email: string;
  reply_to?: string | null;
  cc?: string | null;
  bcc?: string | null;
  subject: string;
  body_html: string;
  attach_pdf?: boolean;
  save_as_default?: boolean;
  manual_attachments?: {
    filename: string;
    content_base64: string;
    content_type?: string;
  }[];
}

export interface SendInvoiceBillEmailResponse {
  code?: number;
  status?: boolean;
  message?: string;
}

export interface SendPreparedMessageRequest {
  move_id: number;
  template_type?: EmailTemplateTab;
  recipient_email?: string | null;
  subject: string;
  body_html: string;
  attach_pdf?: boolean;
  attached_reports?: string[];
  start_date?: string | null;
  end_date?: string | null;
  save_as_default?: boolean;
  manual_attachments?: {
    filename: string;
    content_base64: string;
    content_type?: string;
  }[];
}

export interface InvoiceReminderTemplate {
  id: number;
  template_scope?: EmailTemplateScope;
  name: string;
  reminder_direction: EmailReminderDirection;
  days_offset: number;
  subject: string;
  body_html: string;
  attach_pdf?: boolean;
  is_active?: boolean;
  updated_at?: string;
  available_variables?: EmailTemplateVariable[];
}

export interface GetInvoiceReminderTemplatesRequest {
  template_scope: EmailTemplateScope;
  industry_id?: number | null;
}

export interface GetInvoiceReminderTemplatesResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: {
    templates?: InvoiceReminderTemplate[];
    available_variables?: EmailTemplateVariable[];
  };
}

export interface GetInvoiceReminderTemplateRequest {
  id: number;
  template_scope: EmailTemplateScope;
  industry_id?: number | null;
}

export interface GetInvoiceReminderTemplateResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: InvoiceReminderTemplate;
}

export interface SaveInvoiceReminderTemplateRequest {
  id?: number | null;
  template_scope: EmailTemplateScope;
  industry_id?: number | null;
  reminder_direction: EmailReminderDirection;
  days_offset: number;
  subject: string;
  body_html: string;
  attach_pdf?: boolean;
}

export interface SaveInvoiceReminderTemplateResponse {
  code?: number;
  status?: boolean;
  message?: string;
  id?: number;
}

export interface DeleteInvoiceReminderTemplateRequest {
  id: number;
  template_scope: EmailTemplateScope;
  industry_id?: number | null;
}

export interface SendPreparedPaymentMessageRequest {
  payment_id: number;
  recipient_email?: string | null;
  subject: string;
  body_html: string;
  attach_pdf?: boolean;
  save_as_default?: boolean;
  manual_attachments?: {
    filename: string;
    content_base64: string;
    content_type?: string;
  }[];
}
