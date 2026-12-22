import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnInit,
  ViewChild,
} from '@angular/core';
import { Observable } from 'rxjs';
import {
  GetPreparedEmailResponse,
  SendInvoiceBillEmailResponse,
} from '../../../modules/master-data/pages/email-templates/email-templates.model';
import {
  BaseEmailComposeModal,
  SubmitPreparedEmailContext,
} from '../email-compose-modal/base-email-compose-modal';

@Component({
  selector: 'app-admin-email-compose-modal',
  templateUrl: './admin-email-compose-modal.component.html',
  styleUrl: '../email-compose-modal/email-compose-modal.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminEmailComposeModalComponent extends BaseEmailComposeModal implements OnInit {
  @ViewChild('composeBody') protected override composeBodyRef?: ElementRef<HTMLDivElement>;
  @ViewChild('subjectInput') protected override subjectInputRef?: ElementRef<HTMLDivElement>;

  paymentId?: number;

  ngOnInit(): void {
    this.initComposeModal();
  }

  @HostListener('document:keydown.escape', ['$event'])
  onEscapeKey(event: KeyboardEvent): void {
    this.handleEscapeKey(event);
  }

  protected override validateRequiredIds(): boolean {
    if (this.isPaymentTemplate() ? !this.paymentId : !this.moveId) {
      this.toastService.error(this.isPaymentTemplate() ? 'Payment ID is missing' : 'Invoice/Bill ID is missing');
      return false;
    }
    return true;
  }

  protected override fetchPreparedEmail(_forceSystemDefault: boolean): Observable<GetPreparedEmailResponse> {
    return this.isPaymentTemplate()
      ? this.templateService.getAdminPreparedPaymentEmail({
          payment_id: this.paymentId!,
        })
      : this.templateService.getAdminPreparedEmail({
          move_id: this.moveId!,
          template_type: this.templateType,
        });
  }

  protected override fetchDocumentPreviewPdf(): Observable<Blob> {
    return this.isPaymentTemplate()
      ? this.templateService.printAdminPaymentPdf(this.paymentId!)
      : this.templateService.printAdminAccountMovePdf(this.moveId!);
  }

  protected override fetchPartnerLedgerPreviewPdf(
    startDate: string | null,
    endDate: string | null,
  ): Observable<Blob> {
    const partnerId = this.partnerId || this.invoiceData?.mobile_user_id || this.invoiceData?.customer_id;
    if (partnerId) {
      return this.templateService.printAdminPartnerLedgerReport({
        partner_id: Number(partnerId),
        start_date: startDate,
        end_date: endDate,
      });
    }
    return this.templateService.printPartnerLedgerPdf({
      move_id: this.moveId!,
      user_id: null,
      start_date: startDate,
      end_date: endDate,
    });
  }

  protected override submitPreparedEmail(ctx: SubmitPreparedEmailContext): Observable<SendInvoiceBillEmailResponse> {
    return this.isPaymentTemplate()
      ? this.templateService.sendAdminPreparedPaymentEmail({
          payment_id: this.paymentId!,
          recipient_email: ctx.toList.join(', '),
          subject: ctx.subject,
          body_html: ctx.bodyHtml,
          attach_pdf: ctx.attachPdf,
          ...(ctx.replyTo ? { reply_to: ctx.replyTo } : {}),
          ...(ctx.cc ? { cc: ctx.cc } : {}),
          ...(ctx.bcc ? { bcc: ctx.bcc } : {}),
          ...(ctx.manualAttachments.length > 0 ? { manual_attachments: ctx.manualAttachments } : {}),
          ...(ctx.saveAsDefault ? { save_as_default: true } : {}),
        })
      : this.templateService.sendAdminPreparedEmail({
          move_id: this.moveId!,
          template_type: this.templateType,
          recipient_email: ctx.toList.join(', '),
          subject: ctx.subject,
          body_html: ctx.bodyHtml,
          attach_pdf: ctx.attachPdf,
          ...(ctx.replyTo ? { reply_to: ctx.replyTo } : {}),
          ...(ctx.cc ? { cc: ctx.cc } : {}),
          ...(ctx.bcc ? { bcc: ctx.bcc } : {}),
          ...(ctx.attachedReportTypes.length > 0 ? { attached_reports: ctx.attachedReportTypes } : {}),
          ...(ctx.startDate ? { start_date: ctx.startDate } : {}),
          ...(ctx.endDate ? { end_date: ctx.endDate } : {}),
          ...(ctx.manualAttachments.length > 0 ? { manual_attachments: ctx.manualAttachments } : {}),
          ...(ctx.saveAsDefault ? { save_as_default: true } : {}),
        });
  }
}
