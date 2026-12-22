import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnInit,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { take } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import { ChatService } from '../../../core/services/chat.service';
import { isApiSuccess } from '../../../core/utils/api-error.util';
import {
  GetPreparedEmailResponse,
  PreparedEmailData,
  SendInvoiceBillEmailResponse,
} from '../../../modules/master-data/pages/email-templates/email-templates.model';
import {
  AttachedFileItem,
  AttachedReportItem,
  BaseEmailComposeModal,
  LedgerDatePreset,
  SubmitPreparedEmailContext,
} from './base-email-compose-modal';

export type { AttachedFileItem, AttachedReportItem, LedgerDatePreset };

@Component({
  selector: 'app-email-compose-modal',
  templateUrl: './email-compose-modal.component.html',
  styleUrl: './email-compose-modal.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmailComposeModalComponent extends BaseEmailComposeModal implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly chatService = inject(ChatService);

  @ViewChild('composeBody') protected override composeBodyRef?: ElementRef<HTMLDivElement>;
  @ViewChild('subjectInput') protected override subjectInputRef?: ElementRef<HTMLDivElement>;

  paymentId?: number;
  documentHtml?: string;
  partnerLedgerHtml?: string;

  readonly isResetting = signal(false);
  readonly isCustomized = signal(false);

  ngOnInit(): void {
    this.initComposeModal();
  }

  @HostListener('document:keydown.escape', ['$event'])
  onEscapeKey(event: KeyboardEvent): void {
    this.handleEscapeKey(event);
  }

  protected override validateRequiredIds(): boolean {
    if (this.preloadedEmail) return true;
    if (this.isPaymentTemplate() ? !this.paymentId : !this.moveId) {
      this.toastService.error(this.isPaymentTemplate() ? 'Payment ID is missing' : 'Invoice/Bill ID is missing');
      return false;
    }
    return true;
  }

  protected override onPreparedEmailLoadStart(forceSystemDefault: boolean): void {
    if (forceSystemDefault) {
      this.isResetting.set(true);
    } else {
      this.isLoading.set(true);
    }
  }

  protected override onPreparedEmailLoadFinish(): void {
    this.isLoading.set(false);
    this.isResetting.set(false);
  }

  protected override fetchPreparedEmail(forceSystemDefault: boolean): Observable<GetPreparedEmailResponse> {
    return this.isPaymentTemplate()
      ? this.templateService.getPreparedPaymentEmail({
          payment_id: this.paymentId!,
          force_system_default: forceSystemDefault,
        })
      : this.templateService.getPreparedEmail({
          move_id: this.moveId!,
          template_type: this.templateType,
          force_system_default: forceSystemDefault,
        });
  }

  protected override onPreparedEmailApplied(data: PreparedEmailData, forceSystemDefault: boolean): void {
    this.isCustomized.set(data.is_customized ?? false);
    if (forceSystemDefault) {
      this.toastService.success('Reset to system default template');
    }
    if (this.isMessageMode()) {
      if (!this.recipientEmail().trim() && this.partnerEmail.trim()) {
        this.recipientEmail.set(this.partnerEmail.trim());
      }
      this.verifyCloakroomConnection();
    }
  }

  private verifyCloakroomConnection(): void {
    const targetEmail = (this.recipientEmail() || this.partnerEmail).trim().toLowerCase();
    if (!targetEmail) {
      this.cloakroomConnected.set(false);
      this.cloakroomStatusMessage.set('Customer/Vendor email is missing. Add an email address to link with Cloakroom.');
      return;
    }

    this.isCheckingCloakroom.set(true);
    this.cloakroomConnected.set(false);
    this.cloakroomStatusMessage.set('Checking Cloakroom connection...');

    this.chatService
      .getWorkspaceSession(targetEmail)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isCheckingCloakroom.set(false);
          const sess = isApiSuccess(res) ? res.data : null;
          if (!sess || !sess.is_station_enabled || !sess.is_connected) {
            this.cloakroomConnected.set(false);
            this.cloakroomStatusMessage.set('Cloakroom chat is not active for your account on this station.');
            return;
          }
          if (!sess.is_target_connected || !sess.conversation_id) {
            this.cloakroomConnected.set(false);
            this.cloakroomStatusMessage.set('This customer/vendor has not accepted their Cloakroom workspace invitation yet.');
            return;
          }
          this.cloakroomConnected.set(true);
          this.cloakroomStatusMessage.set('Connected on Cloakroom');
        },
        error: () => {
          this.isCheckingCloakroom.set(false);
          this.cloakroomConnected.set(false);
          this.cloakroomStatusMessage.set('Unable to verify Cloakroom connection.');
        },
      });
  }

  protected override fetchDocumentPreviewPdf(): Observable<Blob> {
    if (this.templateType === 'overdue' && this.overdueStatementPdfLoader) {
      return this.overdueStatementPdfLoader(Number(this.partnerId));
    }
    return this.isPaymentTemplate()
      ? this.templateService.printPaymentPdf(this.paymentId!)
      : this.templateService.printAccountMovePdf(this.moveId!);
  }

  protected override fetchPartnerLedgerPreviewPdf(
    startDate: string | null,
    endDate: string | null,
  ): Observable<Blob> {
    const partnerId = this.partnerId || this.invoiceData?.mobile_user_id || this.invoiceData?.customer_id;
    return this.templateService.printPartnerLedgerPdf({
      move_id: this.moveId!,
      user_id: partnerId ? Number(partnerId) : null,
      start_date: startDate,
      end_date: endDate,
    });
  }

  protected override submitPreparedEmail(ctx: SubmitPreparedEmailContext): Observable<SendInvoiceBillEmailResponse> {
    if (this.templateType === 'overdue' && !this.isMessageMode()) {
      return this.templateService.sendClientOverdueStatementEmail({
        partner_id: Number(this.partnerId),
        industry_id: this.authService.getStoredIndustryId(),
        recipient_email: ctx.toList.join(', '),
        reply_to: ctx.replyTo,
        cc: ctx.cc || null,
        bcc: ctx.bcc || null,
        subject: ctx.subject,
        body_html: ctx.bodyHtml,
        attach_pdf: ctx.attachPdf,
        save_as_default: ctx.saveAsDefault,
        manual_attachments: ctx.manualAttachments,
      });
    }
    if (this.isMessageMode()) {
      const targetEmail = ctx.toList[0] || this.recipientEmail().trim() || this.partnerEmail.trim() || null;
      return this.isPaymentTemplate()
        ? this.templateService.sendPreparedPaymentMessage({
            payment_id: this.paymentId!,
            recipient_email: targetEmail,
            subject: ctx.subject,
            body_html: ctx.bodyHtml,
            attach_pdf: ctx.attachPdf,
            save_as_default: ctx.saveAsDefault,
            manual_attachments: ctx.manualAttachments,
          })
        : this.templateService.sendPreparedMessage({
            move_id: this.moveId!,
            template_type: this.templateType,
            recipient_email: targetEmail,
            subject: ctx.subject,
            body_html: ctx.bodyHtml,
            attach_pdf: ctx.attachPdf,
            attached_reports: ctx.attachedReportTypes,
            start_date: ctx.startDate,
            end_date: ctx.endDate,
            manual_attachments: ctx.manualAttachments,
            save_as_default: ctx.saveAsDefault,
          });
    }

    return this.isPaymentTemplate()
      ? this.templateService.sendPreparedPaymentEmail({
          payment_id: this.paymentId!,
          recipient_email: ctx.toList.join(', '),
          reply_to: ctx.replyTo,
          cc: ctx.cc || null,
          bcc: ctx.bcc || null,
          subject: ctx.subject,
          body_html: ctx.bodyHtml,
          attach_pdf: ctx.attachPdf,
          save_as_default: ctx.saveAsDefault,
          manual_attachments: ctx.manualAttachments,
        })
      : this.templateService.sendPreparedEmail({
          move_id: this.moveId!,
          recipient_email: ctx.toList.join(', '),
          reply_to: ctx.replyTo,
          cc: ctx.cc || null,
          bcc: ctx.bcc || null,
          subject: ctx.subject,
          body_html: ctx.bodyHtml,
          attach_pdf: ctx.attachPdf,
          attached_reports: ctx.attachedReportTypes,
          start_date: ctx.startDate,
          end_date: ctx.endDate,
          manual_attachments: ctx.manualAttachments,
          save_as_default: ctx.saveAsDefault,
          template_type: this.templateType,
        });
  }

  buildPartnerLedgerHtml(
    ledgerPartner: any,
    startDate?: string | null,
    endDate?: string | null,
    _dateLabel?: string | null,
  ): string {
    const stationName = this.authService.currentUser()?.stationName || this.invoiceData?.industry_name || 'Nexora ERP';
    const profile = this.authService.currentUser()?.profile;

    const companyName = this.invoiceData?.reporting_company_name?.trim() || stationName;
    const themeColor =
      this.invoiceData?.reporting_theme_color && /^#[0-9A-Fa-f]{6}$/.test(this.invoiceData.reporting_theme_color.trim())
        ? this.invoiceData.reporting_theme_color.trim()
        : '#063bea';
    const logoUrl = this.invoiceData?.reporting_logo_url?.trim() || null;

    const companyStreet = this.invoiceData?.reporting_street?.trim() || profile?.street?.trim() || '';
    const companyCityState = [
      this.invoiceData?.reporting_city_name?.trim() || profile?.city_name?.trim(),
      this.invoiceData?.reporting_state_name?.trim() || profile?.state_name?.trim(),
      this.invoiceData?.reporting_pincode?.trim(),
    ]
      .filter(Boolean)
      .join(', ');
    const companyCountry = this.invoiceData?.reporting_country_name?.trim() || profile?.country_name?.trim() || '';

    const companyLines = [companyName, companyStreet, companyCityState, companyCountry].filter(Boolean);

    const titleText = 'Customer Ledger';
    const approxTitleWidth = Math.round(titleText.length * 12.8);
    const textStartX = Math.max(380, 800 - 57 - approxTitleWidth);
    const curveEndX = textStartX - 18;
    const curveStartX = curveEndX - 48;
    const inflectionX = Math.round((curveStartX + curveEndX) / 2);
    const headerPathD = `M 0 0 L 800 0 L 800 102 L ${curveEndX} 102 C ${inflectionX} 102 ${inflectionX} 148 ${curveStartX} 148 L 0 148 Z`;

    const customerName = ledgerPartner?.partner_name || this.invoiceData?.mobile_user_name || 'Customer';
    const customerLines = [
      customerName,
      this.invoiceData?.customer_street?.trim(),
      [this.invoiceData?.customer_city_name?.trim(), this.invoiceData?.customer_state_name?.trim()].filter(Boolean).join(', '),
      this.invoiceData?.customer_country_name?.trim(),
    ].filter(Boolean);

    const statementDate = this.invoiceData?.move_date || new Date().toISOString().substring(0, 10);

    const hexToRgba = (hex: string, alpha: number): string => {
      const clean = hex.replace('#', '').trim();
      if (clean.length === 6) {
        const r = parseInt(clean.substring(0, 2), 16);
        const g = parseInt(clean.substring(2, 4), 16);
        const b = parseInt(clean.substring(4, 6), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }
      return `rgba(1, 27, 62, ${alpha})`;
    };

    const headerBgColor = hexToRgba(themeColor, 0.08);
    const fmt = (val: number | string | null | undefined): string =>
      Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const initialBal = Number(ledgerPartner?.initial_balance || 0);
    const subtotal = ledgerPartner?.subtotal || {};
    const totalDebit = Number(subtotal.total_debit ?? 0);
    const totalCredit = Number(subtotal.total_credit ?? 0);
    const closingBal = Number(subtotal.closing_balance ?? subtotal.balance ?? (initialBal + totalDebit - totalCredit));
    const transactions = Array.isArray(ledgerPartner?.transactions) ? ledgerPartner.transactions : [];

    const rowsHtml: string[] = [
      `
      <tr style="background-color: #f1f5f9; font-weight: 600;">
        <td style="padding: 10px 10px; color: #475569; font-size: 12px;">-</td>
        <td style="padding: 10px 10px; color: #0f172a; font-weight: 600; font-size: 12px;">Opening Balance</td>
        <td style="padding: 10px 10px; color: #64748b; font-size: 12px;">Initial Balance Brought Forward</td>
        <td style="padding: 10px 10px; text-align: right; color: #64748b; font-size: 12px;">-</td>
        <td style="padding: 10px 10px; text-align: right; color: #64748b; font-size: 12px;">-</td>
        <td style="padding: 10px 10px; text-align: right; color: #0f172a; font-weight: 700; font-size: 12px;">₹ ${fmt(initialBal)}</td>
      </tr>
      `,
    ];

    if (!transactions.length) {
      rowsHtml.push(`
        <tr style="background-color: #ffffff;">
          <td colspan="6" style="padding: 18px 10px; text-align: center; color: #64748b; font-size: 12.5px;">
            No transactions recorded for this partner.
          </td>
        </tr>
      `);
    } else {
      transactions.forEach((t: any, idx: number) => {
        const bg = idx % 2 === 1 ? '#f8fafc' : '#ffffff';
        const dStr = t.date || '';
        const refStr = t.reference || `MOVE-#${t.move_id || ''}`;
        const descParts = [t.journal, t.account_name].filter(Boolean);
        const descStr = descParts.join(' • ') || t.transaction_type || '-';
        const debVal = Number(t.debit || 0);
        const credVal = Number(t.credit || 0);
        const balVal = Number(t.balance || 0);

        rowsHtml.push(`
          <tr style="background-color: ${bg}; border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 10px 10px; color: #334155; font-size: 12px;">${dStr}</td>
            <td style="padding: 10px 10px; font-weight: 600; color: #0f172a; font-size: 12px;">${refStr}</td>
            <td style="padding: 10px 10px; color: #475569; font-size: 12px;">${descStr}</td>
            <td style="padding: 10px 10px; text-align: right; color: #0f172a; font-size: 12px;">${debVal > 0 ? `₹ ${fmt(debVal)}` : '-'}</td>
            <td style="padding: 10px 10px; text-align: right; color: #0f172a; font-size: 12px;">${credVal > 0 ? `₹ ${fmt(credVal)}` : '-'}</td>
            <td style="padding: 10px 10px; text-align: right; font-weight: 600; color: #0f172a; font-size: 12px;">₹ ${fmt(balVal)}</td>
          </tr>
        `);
      });
    }

    const gstVal = this.invoiceData?.reporting_gst_number?.trim() || '';
    const vatVal = this.invoiceData?.reporting_vat_number?.trim() || '';
    const cinVal = this.invoiceData?.reporting_cin_number?.trim() || '';
    const taxLines: string[] = [];
    if (gstVal) taxLines.push(`GSTIN: ${gstVal}`);
    if (vatVal) taxLines.push(`VAT: ${vatVal}`);
    if (cinVal) taxLines.push(`CIN: ${cinVal}`);

    const companyPhone = this.invoiceData?.reporting_phone?.trim() || this.invoiceData?.industry_mobile?.trim() || profile?.mobile_number?.trim() || '';
    const companyEmail = this.invoiceData?.reporting_email?.trim() || this.invoiceData?.industry_email?.trim() || profile?.email?.trim() || '';
    const footerContactText = [companyPhone, companyEmail].filter(Boolean).join(' | ');

    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="utf-8">
        <title>${titleText} - ${customerName}</title>
        <style>
          @page { size: A4; margin: 0; }
          *, *::before, *::after { box-sizing: border-box; }
          html, body {
            margin: 0; padding: 0; background: #ffffff; color: #0f172a;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            font-size: 12px; line-height: 1.4;
            -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
          }
          .odoo-invoice-document { width: 100%; min-height: 297mm; position: relative; background: #ffffff; }
          .header-container { position: relative; width: 100%; height: 148px; overflow: hidden; }
          .header-bg-svg { position: absolute; top: 0; left: 0; width: 100%; height: 148px; display: block; pointer-events: none; }
          .header-content { position: relative; z-index: 1; height: 100%; padding: 0 15mm; }
          .header-top-row { display: flex; justify-content: space-between; align-items: flex-start; height: 100%; }
          .company-logo-box { height: 100%; display: flex; align-items: center; padding-bottom: 6px; }
          .company-logo { max-height: 84px; max-width: 170px; height: auto; object-fit: contain; display: block; }
          .company-details-right { text-align: right; max-width: 52%; padding-top: 10px; }
          .company-name { font-size: 13px; font-weight: 700; color: #0f172a; line-height: 1.3; margin-bottom: 2px; }
          .company-address-line { font-size: 10px; color: #475569; line-height: 1.3; }
          .company-tax-line { font-size: 9.5px; color: #64748b; line-height: 1.25; }
          .header-invoice-title { position: absolute; right: 15mm; bottom: 8px; font-size: 24px; font-weight: 400; color: ${themeColor}; letter-spacing: -0.2px; line-height: 1.15; white-space: nowrap; }
          .invoice-body { padding: 26px 15mm 28mm 15mm; }
          .customer-info-left { margin-bottom: 20px; }
          .customer-name { font-size: 13.5px; font-weight: 700; color: #0f172a; margin-bottom: 3px; }
          .customer-address-line { font-size: 12px; color: #475569; line-height: 1.38; }
          .odoo-table { width: 100%; border-collapse: collapse; margin-top: 10px; margin-bottom: 18px; }
          .odoo-table th { font-size: 11.5px; font-weight: 600; color: #334155; padding: 9px 10px; border-bottom: 1px solid #cbd5e1; background: transparent; }
          .odoo-totals-container { display: flex; justify-content: flex-end; margin-top: 14px; }
          .odoo-totals-block { width: 320px; }
          .odoo-total-row { display: flex; justify-content: space-between; padding: 5px 12px; font-size: 12.5px; color: #334155; }
          .odoo-total-row span:first-child { font-weight: 600; }
          .odoo-total-row span:last-child { color: #0f172a; font-weight: 500; }
          .odoo-total-grand { display: flex; justify-content: space-between; align-items: center; background: ${headerBgColor}; padding: 9px 12px; margin-top: 6px; font-size: 13.5px; font-weight: 700; color: ${themeColor}; border-radius: 4px; border-left: 3px solid ${themeColor}; }
          .odoo-page-footer { position: absolute; bottom: 7mm; left: 15mm; right: 15mm; box-sizing: border-box; }
          .odoo-footer-line { width: 100%; height: 1px; border-top: 1px solid #cbd5e1; margin-bottom: 6px; }
          .odoo-footer-content { display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; color: #64748b; line-height: 1.3; }
          .odoo-footer-left { flex: 1; }
          .odoo-footer-center { flex: 2; text-align: center; white-space: nowrap; }
          .odoo-footer-right { flex: 1; text-align: right; white-space: nowrap; font-size: 10.5px; color: #64748b; }
        </style>
      </head>
      <body>
        <div class="odoo-invoice-document">
          <div class="header-container">
            <svg class="header-bg-svg" viewBox="0 0 800 148" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
              <path d="${headerPathD}" fill="${headerBgColor}" />
            </svg>
            <div class="header-content">
              <div class="header-top-row">
                <div class="company-logo-box">
                  ${logoUrl ? `<img src="${logoUrl}" class="company-logo" height="84" style="max-height: 84px; max-width: 170px; height: auto; object-fit: contain;" alt="${companyName}" />` : ''}
                </div>
                <div class="company-details-right">
                  <div class="company-name">${companyName}</div>
                  ${companyLines.slice(1).map((l) => `<div class="company-address-line">${l}</div>`).join('')}
                  ${taxLines.map((t) => `<div class="company-tax-line">${t}</div>`).join('')}
                </div>
              </div>
              <div class="header-invoice-title">${titleText}</div>
            </div>
          </div>
          <div class="invoice-body">
            <div class="customer-info-left">
              ${customerLines.map((l, idx) => `<div class="${idx === 0 ? 'customer-name' : 'customer-address-line'}">${l}</div>`).join('')}
            </div>
            <div style="display: flex; justify-content: center; margin: 10px 0 20px 0;">
              <div style="display: inline-flex; align-items: center; gap: 8px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 20px; padding: 6px 20px;">
                <span style="font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px;">
                  ${startDate && endDate ? 'Statement Period' : 'Statement Date'}
                </span>
                <span style="color: #cbd5e1; font-weight: 300;">•</span>
                <span style="font-size: 12.5px; font-weight: 600; color: #0f172a;">
                  ${startDate && endDate ? `${startDate} to ${endDate}` : (statementDate || 'All Time')}
                </span>
              </div>
            </div>
            <table class="odoo-table">
              <thead>
                <tr>
                  <th style="text-align: left; width: 90px;">Date</th>
                  <th style="text-align: left; width: 130px;">Reference</th>
                  <th style="text-align: left;">Journal / Description</th>
                  <th style="text-align: right; width: 95px;">Debit</th>
                  <th style="text-align: right; width: 95px;">Credit</th>
                  <th style="text-align: right; width: 110px;">Balance</th>
                </tr>
              </thead>
              <tbody>${rowsHtml.join('')}</tbody>
            </table>
            <div class="odoo-totals-container">
              <div class="odoo-totals-block">
                <div class="odoo-total-row"><span>Initial Balance</span><span>₹ ${fmt(initialBal)}</span></div>
                <div class="odoo-total-row"><span>Total Debits</span><span>₹ ${fmt(totalDebit)}</span></div>
                <div class="odoo-total-row"><span>Total Credits</span><span>₹ ${fmt(totalCredit)}</span></div>
                <div class="odoo-total-grand"><span>Closing Balance</span><span>₹ ${fmt(closingBal)}</span></div>
              </div>
            </div>
          </div>
          <div class="odoo-page-footer">
            <div class="odoo-footer-line"></div>
            <div class="odoo-footer-content">
              <div class="odoo-footer-left"></div>
              <div class="odoo-footer-center">${footerContactText}</div>
              <div class="odoo-footer-right">Page 1 / 1</div>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;
  }
}
