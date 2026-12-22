import {
  ChangeDetectorRef,
  DestroyRef,
  ElementRef,
  inject,
  computed,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { Observable } from 'rxjs';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../core/services/toast.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import {
  EmailTemplateTab,
  EmailTemplateVariable,
  GetPreparedEmailResponse,
  PreparedEmailData,
  SendInvoiceBillEmailResponse,
} from '../../../modules/master-data/pages/email-templates/email-templates.model';
import { EmailTemplatesService } from '../../../modules/master-data/pages/email-templates/email-templates.service';

export interface AttachedFileItem {
  id: string;
  file: File;
  name: string;
  sizeFormatted: string;
}

export interface AttachedReportItem {
  id: string;
  name: string;
  type: 'partner_ledger' | 'outstanding_summary';
  startDate?: string | null;
  endDate?: string | null;
  dateLabel?: string;
}

export interface LedgerDatePreset {
  id: 'this_month' | 'last_month' | 'this_year' | 'custom' | string;
  label: string;
  sublabel: string;
  startDate: string | null;
  endDate: string | null;
}

export interface SubmitPreparedEmailContext {
  toList: string[];
  cc: string;
  bcc: string;
  replyTo: string | null;
  subject: string;
  bodyHtml: string;
  attachPdf: boolean;
  attachedReportTypes: string[];
  startDate: string | null;
  endDate: string | null;
  manualAttachments: { filename: string; content_base64: string; content_type: string }[];
  saveAsDefault: boolean;
}

/** Shared rich-text compose modal state, variable pills, attachments, and PDF preview behavior. */
export abstract class BaseEmailComposeModal {
  readonly activeModal = inject(NgbActiveModal);
  protected readonly templateService = inject(EmailTemplatesService);
  protected readonly toastService = inject(ToastService);
  protected readonly destroyRef = inject(DestroyRef);
  protected readonly cdr = inject(ChangeDetectorRef);
  protected readonly sanitizer = inject(DomSanitizer);

  protected abstract composeBodyRef?: ElementRef<HTMLDivElement>;
  protected abstract subjectInputRef?: ElementRef<HTMLDivElement>;

  moveId?: number;
  templateType: EmailTemplateTab = 'invoice';
  documentNumber = '';
  invoiceData?: any;
  partnerId?: number;
  overdueStatementPdfLoader?: (partnerId: number) => Observable<Blob>;
  composeMode: 'email' | 'message' = 'email';
  partnerEmail = '';
  partnerName = '';
  preloadedEmail?: PreparedEmailData;

  readonly isLoading = signal(true);
  readonly isSending = signal(false);
  readonly isCheckingCloakroom = signal(false);
  readonly cloakroomConnected = signal(false);
  readonly cloakroomStatusMessage = signal('');

  readonly recipientEmail = signal('');
  readonly replyToEmail = signal('');
  readonly ccEmail = signal('');
  readonly isCcOpen = signal(false);
  readonly bccEmail = signal('');
  readonly isBccOpen = signal(false);
  readonly subject = signal('');
  readonly attachPdf = signal(true);
  readonly saveAsDefault = signal(false);
  readonly templateName = signal('');
  readonly preparedData = signal<PreparedEmailData | null>(null);
  readonly attachedFiles = signal<AttachedFileItem[]>([]);
  readonly attachedReports = signal<AttachedReportItem[]>([]);
  readonly isReportsDropdownOpen = signal(false);
  readonly isLedgerSubmenuOpen = signal(false);
  readonly ledgerSubmenuCoords = signal<{ top: number; left: number } | null>(null);
  readonly isCustomDateOpen = signal(false);
  readonly customStartDate = signal<string>('');
  readonly customEndDate = signal<string>('');
  private ledgerSubmenuTimer: ReturnType<typeof setTimeout> | null = null;
  readonly ledgerPresets = computed(() => this.getLedgerDatePresets());

  readonly previewState = signal<{
    isOpen: boolean;
    title: string;
    type: 'invoice_pdf' | 'partner_ledger' | 'outstanding_summary';
    url: SafeResourceUrl | null;
    rawBlobUrl: string | null;
    isLoading: boolean;
  }>({
    isOpen: false,
    title: '',
    type: 'invoice_pdf',
    url: null,
    rawBlobUrl: null,
    isLoading: false,
  });

  protected readonly previewCache = new Map<
    string,
    { blobUrl: string; safeUrl: SafeResourceUrl }
  >();

  readonly previewableDocuments = computed(() => {
    const list: {
      type: 'invoice_pdf' | 'partner_ledger' | 'outstanding_summary';
      name: string;
      label: string;
    }[] = [];
    if (this.attachPdf()) {
      list.push({
        type: 'invoice_pdf',
        name: `${this.documentNumber || (this.isPaymentTemplate() ? 'Payment' : this.templateType === 'bill' ? 'Bill' : this.templateType === 'overdue' ? 'Overdue Statement' : 'Invoice')}.pdf`,
        label: this.isPaymentTemplate() ? 'Payment PDF' : this.templateType === 'bill' ? 'Bill PDF' : this.templateType === 'overdue' ? 'Overdue Statement PDF' : 'Invoice PDF',
      });
    }
    for (const r of this.attachedReports()) {
      list.push({
        type: r.type,
        name: r.name,
        label:
          r.type === 'partner_ledger'
            ? 'Partner Ledger'
            : 'Outstanding Summary',
      });
    }
    return list;
  });

  readonly isVarDropdownOpen = signal(false);
  readonly lastFocusedTarget = signal<'subject' | 'editor'>('editor');
  readonly variables = signal<EmailTemplateVariable[]>([]);

  readonly isBold = signal<boolean>(false);
  readonly isItalic = signal<boolean>(false);
  readonly isUnderline = signal<boolean>(false);
  readonly isList = signal<boolean>(false);
  readonly isAlignLeft = signal<boolean>(false);
  readonly isAlignCenter = signal<boolean>(false);
  readonly isFullscreen = signal<boolean>(false);
  readonly fontSize = signal<string>('3');

  private savedEditorRange: Range | null = null;
  private savedSubjectRange: Range | null = null;

  private readonly onSelectionChange = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const node = sel.anchorNode;
    if (node && this.composeBodyRef?.nativeElement?.contains(node)) {
      this.updateFormattingState();
    }
  };

  readonly groupedVariables = computed(() => {
    const list = this.variables();
    const map = new Map<string, EmailTemplateVariable[]>();
    for (const item of list) {
      const grp = item.group || 'General';
      if (!map.has(grp)) {
        map.set(grp, []);
      }
      map.get(grp)!.push(item);
    }
    return Array.from(map.entries()).map(([groupName, items]) => ({
      groupName,
      items,
    }));
  });

  protected initComposeModal(): void {
    document.addEventListener('selectionchange', this.onSelectionChange);
    this.destroyRef.onDestroy(() => {
      this.cancelCloseLedgerSubmenu();
      document.removeEventListener('selectionchange', this.onSelectionChange);
      for (const entry of this.previewCache.values()) {
        URL.revokeObjectURL(entry.blobUrl);
      }
      this.previewCache.clear();
    });

    if (!this.validateRequiredIds()) {
      this.activeModal.dismiss();
      return;
    }
    this.loadPreparedEmail(false);
  }

  protected abstract validateRequiredIds(): boolean;
  protected abstract fetchPreparedEmail(forceSystemDefault: boolean): Observable<GetPreparedEmailResponse>;
  protected abstract fetchDocumentPreviewPdf(): Observable<Blob>;
  protected abstract fetchPartnerLedgerPreviewPdf(startDate: string | null, endDate: string | null): Observable<Blob>;
  protected abstract submitPreparedEmail(ctx: SubmitPreparedEmailContext): Observable<SendInvoiceBillEmailResponse>;

  protected onPreparedEmailLoadStart(_forceSystemDefault: boolean): void {
    this.isLoading.set(true);
  }

  protected onPreparedEmailLoadFinish(): void {
    this.isLoading.set(false);
  }

  protected onPreparedEmailApplied(_data: PreparedEmailData, _forceSystemDefault: boolean): void {
    // Subclasses can track customized template flags or reset feedback here.
  }

  isPaymentTemplate(): boolean {
    return this.templateType === 'payment';
  }

  isMessageMode(): boolean {
    return this.composeMode === 'message';
  }

  documentTypeLabel(): string {
    if (this.templateType === 'payment') return 'Payment';
    if (this.templateType === 'bill') return 'Vendor Bill';
    if (this.templateType === 'overdue') return 'Overdue Statement';
    return 'Customer Invoice';
  }

  handleEscapeKey(event: KeyboardEvent): void {
    if (this.previewState().isOpen) {
      event.preventDefault();
      this.closePreview();
    }
  }

  loadPreparedEmail(forceSystemDefault = false): void {
    this.onPreparedEmailLoadStart(forceSystemDefault);

    (this.preloadedEmail
      ? new Observable<GetPreparedEmailResponse>((subscriber) => {
          subscriber.next({ status: true, data: this.preloadedEmail } as GetPreparedEmailResponse);
          subscriber.complete();
        })
      : this.fetchPreparedEmail(forceSystemDefault))
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.onPreparedEmailLoadFinish();
          if (res?.status && res.data) {
            const d = res.data;
            this.preparedData.set(d);
            this.recipientEmail.set(d.recipient_email || '');
            if (d.reply_to_email) {
              this.replyToEmail.set(d.reply_to_email);
            }
            this.subject.set(d.subject || '');
            this.attachPdf.set(d.attach_pdf ?? true);
            this.templateName.set(d.template_name || this.documentTypeLabel());

            if (d.available_variables && Array.isArray(d.available_variables) && d.available_variables.length > 0) {
              this.variables.set(d.available_variables);
            } else {
              this.variables.set(this.getDefaultVariables(this.templateType));
            }

            this.onPreparedEmailApplied(d, forceSystemDefault);
            this.cdr.detectChanges();

            if (this.subjectInputRef?.nativeElement) {
              const subHtml = this.convertSubjectToPills(d.subject || '', this.variables());
              this.subjectInputRef.nativeElement.innerHTML = subHtml;
              this.ensureTrailingTextNode(this.subjectInputRef.nativeElement);
            }

            if (this.composeBodyRef?.nativeElement) {
              this.composeBodyRef.nativeElement.innerHTML = d.body_html || '';
              this.ensureTrailingTextNode(this.composeBodyRef.nativeElement);
            }

            this.cdr.markForCheck();
          } else {
            this.toastService.error(res?.message || 'Failed to prepare email template');
          }
        },
        error: (err: unknown) => {
          this.onPreparedEmailLoadFinish();
          this.toastService.error(extractApiErrorMessage(err, 'Failed to prepare email'));
        },
      });
  }

  protected getDefaultVariables(type: EmailTemplateTab): EmailTemplateVariable[] {
    if (type === 'payment') {
      return [
        { key: 'partner_name', label: 'Partner Name', group: 'Partner', sample: 'John Doe' },
        { key: 'partner_email', label: 'Partner Email', group: 'Partner', sample: 'partner@example.com' },
        { key: 'fuel_station_name', label: 'Station Name', group: 'Station', sample: 'Metro Highway Fuel' },
        { key: 'payment_number', label: 'Payment Number', group: 'Payment', sample: 'PMT/2026/00001' },
        { key: 'payment_date', label: 'Payment Date', group: 'Payment', sample: '2026-11-18' },
        { key: 'payment_amount', label: 'Payment Amount', group: 'Financials', sample: '₹5,000.00' },
      ];
    }
    if (type === 'bill') {
      return [
        { key: 'vendor_name', label: 'Vendor Name', group: 'Vendor', sample: 'ACME Fuel Suppliers' },
        { key: 'vendor_email', label: 'Vendor Email', group: 'Vendor', sample: 'billing@acmefuel.com' },
        { key: 'vendor_phone', label: 'Vendor Phone', group: 'Vendor', sample: '+91 98765 43210' },
        { key: 'fuel_station_name', label: 'Station Name', group: 'Station', sample: 'Metro Highway Fuel' },
        { key: 'fuel_station_city', label: 'Station City', group: 'Station', sample: 'Mumbai' },
        { key: 'bill_number', label: 'Bill Number', group: 'Bill', sample: 'BILL/2026/001' },
        { key: 'bill_date', label: 'Bill Date', group: 'Bill', sample: '2026-11-18' },
        { key: 'total_amount', label: 'Total Amount', group: 'Financials', sample: '₹25,000.00' },
        { key: 'total_untaxed_amount', label: 'Total Untaxed Amount', group: 'Financials', sample: '₹21,186.44' },
      ];
    }
    return [
      { key: 'customer_name', label: 'Customer Name', group: 'Customer', sample: 'John Doe' },
      { key: 'customer_email', label: 'Customer Email', group: 'Customer', sample: 'john@example.com' },
      { key: 'customer_phone', label: 'Customer Phone', group: 'Customer', sample: '+91 98765 00000' },
      { key: 'fuel_station_name', label: 'Station Name', group: 'Station', sample: 'Metro Highway Fuel' },
      { key: 'fuel_station_city', label: 'Station City', group: 'Station', sample: 'Mumbai' },
      { key: 'invoice_number', label: 'Invoice Number', group: 'Invoice', sample: 'INV/2026/001' },
      { key: 'invoice_date', label: 'Invoice Date', group: 'Invoice', sample: '2026-11-18' },
      { key: 'total_amount', label: 'Total Amount', group: 'Financials', sample: '₹5,000.00' },
      { key: 'total_untaxed_amount', label: 'Total Untaxed Amount', group: 'Financials', sample: '₹4,237.28' },
    ];
  }

  getLedgerDatePresets(): LedgerDatePreset[] {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();

    const toYmd = (d: Date): string => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const cmStart = new Date(year, month, 1);
    const cmEnd = new Date(year, month + 1, 0);
    const lmStart = new Date(year, month - 1, 1);
    const lmEnd = new Date(year, month, 0);
    const tyStart = new Date(year, 0, 1);
    const tyEnd = new Date(year, 11, 31);

    return [
      {
        id: 'this_month',
        label: 'This Month',
        sublabel: `${toYmd(cmStart)} to ${toYmd(cmEnd)}`,
        startDate: toYmd(cmStart),
        endDate: toYmd(cmEnd),
      },
      {
        id: 'last_month',
        label: 'Last Month',
        sublabel: `${toYmd(lmStart)} to ${toYmd(lmEnd)}`,
        startDate: toYmd(lmStart),
        endDate: toYmd(lmEnd),
      },
      {
        id: 'this_year',
        label: 'This Year',
        sublabel: `${toYmd(tyStart)} to ${toYmd(tyEnd)}`,
        startDate: toYmd(tyStart),
        endDate: toYmd(tyEnd),
      },
      {
        id: 'custom',
        label: 'Custom Range',
        sublabel: 'Select custom date range',
        startDate: null,
        endDate: null,
      },
    ];
  }

  isLedgerPresetSelected(presetId: string): boolean {
    const ledger = this.attachedReports().find((r) => r.type === 'partner_ledger');
    if (!ledger) {
      return presetId === 'this_month';
    }
    const presets = this.getLedgerDatePresets();
    const match = presets.find((p) => p.id === presetId);
    if (!match) return false;

    if (presetId === 'custom') {
      const isPresetMatch = presets
        .filter((p) => p.id !== 'custom')
        .some((p) => p.startDate === ledger.startDate && p.endDate === ledger.endDate);
      return !isPresetMatch && !!ledger.startDate && !!ledger.endDate;
    }

    return ledger.startDate === match.startDate && ledger.endDate === match.endDate;
  }

  selectLedgerPreset(preset: LedgerDatePreset): void {
    if (preset.id === 'custom') {
      this.cancelCloseLedgerSubmenu();
      this.isCustomDateOpen.update((v) => !v);
      if (!this.customStartDate() || !this.customEndDate()) {
        const presets = this.getLedgerDatePresets();
        this.customStartDate.set(presets[0].startDate || '');
        this.customEndDate.set(presets[0].endDate || '');
      }
      this.cdr.markForCheck();
      return;
    }
    this.attachReport('partner_ledger', preset);
  }

  applyCustomDateRange(): void {
    const start = this.customStartDate();
    const end = this.customEndDate();
    if (!start || !end) {
      this.toastService.error('Please select both start date and end date');
      return;
    }
    if (start > end) {
      this.toastService.error('Start date cannot be after end date');
      return;
    }
    const preset: LedgerDatePreset = {
      id: 'custom',
      label: `Custom (${start} to ${end})`,
      sublabel: `${start} to ${end}`,
      startDate: start,
      endDate: end,
    };
    this.attachReport('partner_ledger', preset);
  }

  toggleReportsDropdown(): void {
    this.isReportsDropdownOpen.update((v) => !v);
    if (!this.isReportsDropdownOpen()) {
      this.cancelCloseLedgerSubmenu();
      this.isLedgerSubmenuOpen.set(false);
      this.isCustomDateOpen.set(false);
      this.ledgerSubmenuCoords.set(null);
    }
  }

  openLedgerSubmenu(target: HTMLElement): void {
    this.cancelCloseLedgerSubmenu();
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const flyoutWidth = 285;
    const flyoutHeight = this.isCustomDateOpen() ? 390 : 275;

    let left = rect.right + 6;
    let top = rect.top;

    if (left + flyoutWidth > window.innerWidth - 12) {
      left = Math.max(12, rect.left - flyoutWidth - 6);
    }

    if (top + flyoutHeight > window.innerHeight - 12) {
      top = Math.max(12, window.innerHeight - flyoutHeight - 12);
    }

    if (!this.customStartDate() || !this.customEndDate()) {
      const presets = this.getLedgerDatePresets();
      this.customStartDate.set(presets[0].startDate || '');
      this.customEndDate.set(presets[0].endDate || '');
    }

    this.ledgerSubmenuCoords.set({ top, left });
    this.isLedgerSubmenuOpen.set(true);
    this.cdr.markForCheck();
  }

  scheduleCloseLedgerSubmenu(): void {
    this.cancelCloseLedgerSubmenu();
    this.ledgerSubmenuTimer = setTimeout(() => {
      this.isLedgerSubmenuOpen.set(false);
      this.ledgerSubmenuCoords.set(null);
      this.cdr.markForCheck();
    }, 160);
  }

  cancelCloseLedgerSubmenu(): void {
    if (this.ledgerSubmenuTimer) {
      clearTimeout(this.ledgerSubmenuTimer);
      this.ledgerSubmenuTimer = null;
    }
  }

  attachReport(
    type: 'partner_ledger' | 'outstanding_summary',
    preset?: LedgerDatePreset,
  ): void {
    this.cancelCloseLedgerSubmenu();
    this.isReportsDropdownOpen.set(false);
    this.isLedgerSubmenuOpen.set(false);
    this.isCustomDateOpen.set(false);
    this.ledgerSubmenuCoords.set(null);

    const existing = this.attachedReports();
    if (existing.some((r) => r.type === type)) {
      if (type === 'partner_ledger' && preset) {
        this.attachedReports.update((items) =>
          items.map((r) =>
            r.type === 'partner_ledger'
              ? {
                  ...r,
                  startDate: preset.startDate,
                  endDate: preset.endDate,
                  dateLabel: preset.label,
                }
              : r,
          ),
        );
        this.previewCache.clear();
        this.toastService.success(`Updated Partner Ledger date range to ${preset.label}`);
      } else {
        this.toastService.info('This report is already attached.');
      }
      return;
    }

    const effectivePreset =
      preset || (type === 'partner_ledger' ? this.getLedgerDatePresets()[0] : undefined);

    const reportName =
      type === 'partner_ledger' ? 'Customer_Ledger.pdf' : 'Outstanding_Summary.pdf';

    this.attachedReports.update((items) => [
      ...items,
      {
        id: `${type}-${Date.now()}`,
        name: reportName,
        type,
        startDate: effectivePreset?.startDate,
        endDate: effectivePreset?.endDate,
        dateLabel: effectivePreset?.label,
      },
    ]);
    this.toastService.success(
      `Attached ${reportName}${effectivePreset ? ` (${effectivePreset.label})` : ''}`,
    );
  }

  removeReport(id: string): void {
    this.attachedReports.update((items) => items.filter((r) => r.id !== id));
  }

  previewReport(type: 'invoice_pdf' | 'partner_ledger' | 'outstanding_summary', title: string): void {
    this.cancelCloseLedgerSubmenu();
    this.isReportsDropdownOpen.set(false);
    this.isLedgerSubmenuOpen.set(false);
    this.isCustomDateOpen.set(false);
    this.ledgerSubmenuCoords.set(null);
    this.isVarDropdownOpen.set(false);

    if (type === 'invoice_pdf') {
      const cached = this.previewCache.get(type);
      if (cached) {
        this.previewState.set({
          isOpen: true,
          title,
          type,
          url: cached.safeUrl,
          rawBlobUrl: cached.blobUrl,
          isLoading: false,
        });
        this.cdr.markForCheck();
        return;
      }

      this.previewState.set({
        isOpen: true,
        title,
        type,
        url: null,
        rawBlobUrl: null,
        isLoading: true,
      });
      this.cdr.markForCheck();

      this.fetchDocumentPreviewPdf()
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (blob) => {
            const blobUrl = URL.createObjectURL(blob);
            const safeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(blobUrl);
            this.previewCache.set(type, { blobUrl, safeUrl });
            this.previewState.set({
              isOpen: true,
              title,
              type,
              url: safeUrl,
              rawBlobUrl: blobUrl,
              isLoading: false,
            });
            this.cdr.markForCheck();
          },
          error: (err: unknown) => {
            this.toastService.error(
              extractApiErrorMessage(
                err,
                `Failed to generate ${this.isPaymentTemplate() ? 'payment' : this.templateType === 'bill' ? 'bill' : 'invoice'} PDF preview`,
              ),
            );
            this.closePreview();
          },
        });
      return;
    }

    if (type === 'partner_ledger') {
      const attachedItem = this.attachedReports().find((r) => r.type === 'partner_ledger');
      const defaultPreset = this.getLedgerDatePresets()[0];
      const startDate = attachedItem ? attachedItem.startDate : defaultPreset.startDate;
      const endDate = attachedItem ? attachedItem.endDate : defaultPreset.endDate;
      const dateLabel = attachedItem?.dateLabel || defaultPreset.label;
      const reportTitle = 'Partner Ledger';

      this.previewState.set({
        isOpen: true,
        title: `Preview: ${reportTitle} (${dateLabel})`,
        type,
        url: null,
        rawBlobUrl: null,
        isLoading: true,
      });
      this.cdr.markForCheck();

      this.fetchPartnerLedgerPreviewPdf(startDate || null, endDate || null)
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (blob) => {
            const blobUrl = URL.createObjectURL(blob);
            const safeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(blobUrl);
            this.previewState.set({
              isOpen: true,
              title: `Preview: ${reportTitle} (${dateLabel})`,
              type,
              url: safeUrl,
              rawBlobUrl: blobUrl,
              isLoading: false,
            });
            this.cdr.markForCheck();
          },
          error: (err: unknown) => {
            this.toastService.error(
              extractApiErrorMessage(err, `Failed to generate ${reportTitle} preview`),
            );
            this.closePreview();
          },
        });
      return;
    }

    this.previewState.set({
      isOpen: true,
      title,
      type,
      url: null,
      rawBlobUrl: null,
      isLoading: true,
    });

    this.templateService
      .previewReportPdf({
        move_id: this.moveId!,
        report_type: type,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          const blobUrl = URL.createObjectURL(blob);
          const safeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(blobUrl);
          this.previewCache.set(type, { blobUrl, safeUrl });
          this.previewState.set({
            isOpen: true,
            title,
            type,
            url: safeUrl,
            rawBlobUrl: blobUrl,
            isLoading: false,
          });
          this.cdr.markForCheck();
        },
        error: (err: unknown) => {
          this.toastService.error(extractApiErrorMessage(err, 'Failed to generate preview'));
          this.closePreview();
        },
      });
  }

  printCurrentPreview(): void {
    const iframe = document.querySelector('.lightbox-pdf-frame, .lightbox-preview-frame') as HTMLIFrameElement;
    if (iframe?.contentWindow) {
      iframe.contentWindow.focus();
      try {
        iframe.contentWindow.print();
      } catch {
        // Fallback if blocked
      }
    }
  }

  downloadCurrentPreviewPdf(): void {
    const state = this.previewState();
    if (!state.rawBlobUrl) return;

    const a = document.createElement('a');
    a.href = state.rawBlobUrl;
    const cleanDocNum = (this.documentNumber || (this.isPaymentTemplate() ? 'Payment' : 'Invoice')).replace(
      /[/\\?%*:|"<>]/g,
      '_',
    );
    const docName = state.type === 'invoice_pdf'
      ? `${cleanDocNum}.pdf`
      : (state.title.replace(/^Preview:\s*/, '').replace(/[/\\?%*:|"<>]/g, '_') + '.pdf' || 'Document.pdf');
    a.download = docName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  closePreview(): void {
    this.previewState.set({
      isOpen: false,
      title: '',
      type: 'invoice_pdf',
      url: null,
      rawBlobUrl: null,
      isLoading: false,
    });
    this.cdr.markForCheck();
  }

  toggleCc(): void {
    this.isCcOpen.update((v) => !v);
  }

  removeCc(): void {
    this.ccEmail.set('');
    this.isCcOpen.set(false);
  }

  toggleBcc(): void {
    this.isBccOpen.update((v) => !v);
  }

  removeBcc(): void {
    this.bccEmail.set('');
    this.isBccOpen.set(false);
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const newItems: AttachedFileItem[] = [];
    const maxFileSize = 20 * 1024 * 1024;

    for (let i = 0; i < input.files.length; i++) {
      const file = input.files[i];
      if (file.size > maxFileSize) {
        this.toastService.error(`File "${file.name}" exceeds the 20 MB size limit.`);
        continue;
      }
      newItems.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        file,
        name: file.name,
        sizeFormatted: this.formatFileSize(file.size),
      });
    }

    if (newItems.length > 0) {
      this.attachedFiles.update((curr) => [...curr, ...newItems]);
    }
    input.value = '';
  }

  removeAttachedFile(id: string): void {
    this.attachedFiles.update((files) => files.filter((f) => f.id !== id));
  }

  private formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  }

  toggleFullscreen(): void {
    this.isFullscreen.update((v) => !v);
  }

  insertLink(): void {
    const url = prompt('Enter link URL (e.g. https://example.com):');
    if (url) {
      this.execCmd('createLink', url);
    }
  }

  execCmd(command: string, value: string | null = null): void {
    this.composeBodyRef?.nativeElement?.focus();
    document.execCommand(command, false, value ?? undefined);
    this.updateFormattingState();
  }

  onFontSizeChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    if (!select) return;
    const sizeVal = select.value;
    this.fontSize.set(sizeVal);
    this.execCmd('fontSize', sizeVal);
  }

  updateFormattingState(): void {
    try {
      this.isBold.set(document.queryCommandState('bold'));
      this.isItalic.set(document.queryCommandState('italic'));
      this.isUnderline.set(document.queryCommandState('underline'));
      this.isList.set(document.queryCommandState('insertUnorderedList'));
      this.isAlignLeft.set(document.queryCommandState('justifyLeft'));
      this.isAlignCenter.set(document.queryCommandState('justifyCenter'));

      const sz = document.queryCommandValue('fontSize');
      if (sz && ['2', '3', '5', '7'].includes(sz)) {
        this.fontSize.set(sz);
      }
    } catch {
      // Ignore queryCommandState exceptions
    }
  }

  onSubjectFocus(): void {
    this.lastFocusedTarget.set('subject');
    this.recordSubjectCursor();
  }

  onEditorFocus(): void {
    this.lastFocusedTarget.set('editor');
    this.recordEditorCursor();
    this.updateFormattingState();
  }

  recordSubjectCursor(): void {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const subjectEl = this.subjectInputRef?.nativeElement;
      if (subjectEl && subjectEl.contains(range.commonAncestorContainer)) {
        this.savedSubjectRange = range.cloneRange();
      }
    }
  }

  recordEditorCursor(): void {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (this.composeBodyRef?.nativeElement?.contains(range.commonAncestorContainer)) {
      this.savedEditorRange = range.cloneRange();
    }
  }

  onSubjectKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      return;
    }
    if (event.key === 'Backspace') {
      this.handleBackspaceInEditor(event, this.subjectInputRef?.nativeElement);
    } else if (event.key === 'Delete') {
      this.handleDeleteInEditor(event, this.subjectInputRef?.nativeElement);
    }
  }

  onEditorKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Backspace') {
      this.handleBackspaceInEditor(event, this.composeBodyRef?.nativeElement);
    } else if (event.key === 'Delete') {
      this.handleDeleteInEditor(event, this.composeBodyRef?.nativeElement);
    }
  }

  private handleBackspaceInEditor(event: KeyboardEvent, container?: HTMLElement): void {
    if (!container) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!range.collapsed) return;

    const node = range.startContainer;
    const offset = range.startOffset;

    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node as Text).textContent || '';
      const beforeCursor = text.substring(0, offset);
      if (beforeCursor === '' || beforeCursor === '\u00A0' || beforeCursor === '\u200B') {
        const prev = node.previousSibling;
        if (prev && prev instanceof HTMLElement && prev.classList.contains('erp-variable')) {
          event.preventDefault();
          prev.remove();
          return;
        }
      }
    } else if (node === container && offset > 0) {
      const childBefore = container.childNodes[offset - 1];
      if (childBefore && childBefore instanceof HTMLElement && childBefore.classList.contains('erp-variable')) {
        event.preventDefault();
        childBefore.remove();
        return;
      }
    }
  }

  private handleDeleteInEditor(event: KeyboardEvent, container?: HTMLElement): void {
    if (!container) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!range.collapsed) return;

    const node = range.startContainer;
    const offset = range.startOffset;

    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node as Text).textContent || '';
      const afterCursor = text.substring(offset);
      if (afterCursor === '' || afterCursor === '\u00A0' || afterCursor === '\u200B') {
        const next = node.nextSibling;
        if (next && next instanceof HTMLElement && next.classList.contains('erp-variable')) {
          event.preventDefault();
          next.remove();
          return;
        }
      }
    } else if (node === container && offset < container.childNodes.length) {
      const childAfter = container.childNodes[offset];
      if (childAfter && childAfter instanceof HTMLElement && childAfter.classList.contains('erp-variable')) {
        event.preventDefault();
        childAfter.remove();
        return;
      }
    }
  }

  onContainerClick(event: MouseEvent, target: 'subject' | 'editor'): void {
    const container = target === 'subject' ? this.subjectInputRef?.nativeElement : this.composeBodyRef?.nativeElement;
    if (!container) return;

    const clickTarget = event.target as HTMLElement;
    const pill = clickTarget.closest('.erp-variable') as HTMLElement | null;

    if (pill) {
      event.preventDefault();
      event.stopPropagation();
      container.focus();

      const rect = pill.getBoundingClientRect();
      const isLeft = event.clientX < rect.left + rect.width / 2;
      const sel = window.getSelection();
      if (!sel) return;

      const range = document.createRange();
      if (isLeft) {
        let prev = pill.previousSibling;
        if (!prev || prev.nodeType !== Node.TEXT_NODE) {
          prev = document.createTextNode('\u00A0');
          pill.parentNode?.insertBefore(prev, pill);
        }
        range.setStart(prev, (prev as Text).length);
        range.collapse(true);
      } else {
        let next = pill.nextSibling;
        if (!next || next.nodeType !== Node.TEXT_NODE) {
          next = document.createTextNode('\u00A0');
          pill.parentNode?.insertBefore(next, pill.nextSibling);
        }
        range.setStart(next, 0);
        range.collapse(true);
      }
      sel.removeAllRanges();
      sel.addRange(range);
      if (target === 'subject') {
        this.savedSubjectRange = range.cloneRange();
      } else {
        this.savedEditorRange = range.cloneRange();
      }
    }
  }

  protected ensureTrailingTextNode(container: HTMLElement): void {
    if (!container) return;
    const last = container.lastChild;
    if (!last || last.nodeType !== Node.TEXT_NODE) {
      container.appendChild(document.createTextNode('\u00A0'));
    }
  }

  protected convertSubjectToPills(subjectText: string, vars: EmailTemplateVariable[]): string {
    if (!subjectText) return '';
    let result = subjectText;

    for (const v of vars) {
      const pillVal = v.value || v.sample || v.key;
      const pillHtml = `<span class="erp-variable" contenteditable="false" data-var="${v.key}">${pillVal}</span>&nbsp;`;
      result = result.split(`{{${v.key}}}`).join(pillHtml);
      result = result.split(`{{ ${v.key} }}`).join(pillHtml);
    }

    const sortedVars = [...vars]
      .filter((v) => v.value && v.value.length >= 2)
      .sort((a, b) => (b.value?.length || 0) - (a.value?.length || 0));
    for (const v of sortedVars) {
      if (!v.value) continue;
      const pillHtml = `<span class="erp-variable" contenteditable="false" data-var="${v.key}">${v.value}</span>&nbsp;`;
      if (result.includes(v.value) && !result.includes(`data-var="${v.key}"`)) {
        result = result.replace(v.value, pillHtml);
      }
    }

    return result;
  }

  protected extractRenderedText(el?: HTMLElement): string {
    if (!el) return '';
    const clone = el.cloneNode(true) as HTMLElement;
    return (clone.textContent || '').replace(/\u00A0/g, ' ').trim();
  }

  toggleVarDropdown(event: MouseEvent): void {
    event.stopPropagation();
    this.isVarDropdownOpen.update((v) => !v);
  }

  closeDropdown(): void {
    this.isVarDropdownOpen.set(false);
  }

  insertVariable(item: EmailTemplateVariable): void {
    const isSubject = this.lastFocusedTarget() === 'subject';
    const container = isSubject ? this.subjectInputRef?.nativeElement : this.composeBodyRef?.nativeElement;
    let targetRange = isSubject ? this.savedSubjectRange : this.savedEditorRange;

    if (!container) return;
    container.focus();

    const pillVal = item.value || item.sample || item.key;
    const pill = document.createElement('span');
    pill.className = 'erp-variable';
    pill.contentEditable = 'false';
    pill.setAttribute('data-var', item.key);
    pill.textContent = pillVal;

    const spaceAfter = document.createTextNode('\u00A0');
    const sel = window.getSelection();

    if (!targetRange || !container.contains(targetRange.commonAncestorContainer)) {
      if (sel && sel.rangeCount > 0 && container.contains(sel.getRangeAt(0).commonAncestorContainer)) {
        targetRange = sel.getRangeAt(0);
      } else {
        targetRange = document.createRange();
        targetRange.selectNodeContents(container);
        targetRange.collapse(false);
      }
    }

    if (sel) {
      sel.removeAllRanges();
      sel.addRange(targetRange);
    }
    targetRange.deleteContents();

    targetRange.insertNode(spaceAfter);
    targetRange.insertNode(pill);

    const newRange = document.createRange();
    newRange.setStart(spaceAfter, 1);
    newRange.collapse(true);

    if (sel) {
      sel.removeAllRanges();
      sel.addRange(newRange);
    }

    if (isSubject) {
      this.savedSubjectRange = newRange.cloneRange();
    } else {
      this.savedEditorRange = newRange.cloneRange();
    }

    this.closeDropdown();
  }

  async sendEmail(): Promise<void> {
    const to = this.recipientEmail().trim();
    const cc = this.ccEmail().trim();
    const bcc = this.bccEmail().trim();
    const sub = this.subjectInputRef?.nativeElement
      ? this.extractRenderedText(this.subjectInputRef.nativeElement)
      : this.subject().trim();
    this.subject.set(sub);

    const bodyEl = this.composeBodyRef?.nativeElement;
    const rawBodyHtml = bodyEl ? bodyEl.innerHTML : '';
    const bodyHtml = this.stripTrailingEmptyHtml(rawBodyHtml);

    let toList: string[] = [];
    if (this.isMessageMode()) {
      const targetEmail = (to || this.partnerEmail).trim();
      if (!targetEmail) {
        this.toastService.error('Customer/Vendor email is required to send a Cloakroom message');
        return;
      }
      if (!this.cloakroomConnected()) {
        this.toastService.warning(
          this.cloakroomStatusMessage() || 'This customer/vendor is not connected on Cloakroom yet.',
        );
        return;
      }
      toList = [targetEmail];
    } else {
      if (!to) {
        this.toastService.error('Recipient email address is required');
        return;
      }

      toList = to.split(/[,;]+/).map((e) => e.trim()).filter(Boolean);
      if (toList.length === 0) {
        this.toastService.error('Recipient email address is required');
        return;
      }

      for (const email of toList) {
        if (!email.includes('@') || !email.includes('.')) {
          this.toastService.error(`Please enter a valid recipient email: "${email}"`);
          return;
        }
      }

      if (cc) {
        const ccList = cc.split(/[,;]+/).map((e) => e.trim()).filter(Boolean);
        for (const email of ccList) {
          if (!email.includes('@') || !email.includes('.')) {
            this.toastService.error(`Please enter a valid CC email: "${email}"`);
            return;
          }
        }
      }

      if (bcc) {
        const bccList = bcc.split(/[,;]+/).map((e) => e.trim()).filter(Boolean);
        for (const email of bccList) {
          if (!email.includes('@') || !email.includes('.')) {
            this.toastService.error(`Please enter a valid BCC email: "${email}"`);
            return;
          }
        }
      }
    }

    if (!sub) {
      this.toastService.error('Subject line cannot be empty');
      return;
    }

    if (!bodyHtml || !bodyHtml.replace(/<[^>]*>/g, '').trim()) {
      this.toastService.error('Email body cannot be empty');
      return;
    }

    this.isSending.set(true);

    let manualAttachments: { filename: string; content_base64: string; content_type: string }[] = [];
    try {
      manualAttachments = await Promise.all(
        this.attachedFiles().map(async (item) => ({
          filename: item.name,
          content_base64: await this.readFileAsBase64(item.file),
          content_type: item.file.type || 'application/octet-stream',
        })),
      );
    } catch {
      this.isSending.set(false);
      this.toastService.error('Failed to process attached files');
      return;
    }

    const ledgerReport = this.attachedReports().find((r) => r.type === 'partner_ledger');

    this.submitPreparedEmail({
      toList,
      cc,
      bcc,
      replyTo: this.replyToEmail().trim() || null,
      subject: sub,
      bodyHtml,
      attachPdf: this.attachPdf(),
      attachedReportTypes: this.attachedReports().map((r) => r.type),
      startDate: ledgerReport?.startDate || null,
      endDate: ledgerReport?.endDate || null,
      manualAttachments,
      saveAsDefault: this.saveAsDefault(),
    })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSending.set(false);
          if (res?.status) {
            this.toastService.success(res.message || 'Email sent successfully');
            this.activeModal.close(true);
          } else {
            this.toastService.error(res?.message || 'Failed to send email');
          }
        },
        error: (err: unknown) => {
          this.isSending.set(false);
          this.toastService.error(extractApiErrorMessage(err, 'Failed to send email'));
        },
      });
  }

  protected stripTrailingEmptyHtml(html: string): string {
    if (!html) return '';
    let s = html.trim();
    const trailingBreakInside = /(?:<br\s*\/?>|&nbsp;|\s)+(<\/(?:p|div|li|span|h[1-6])>)$/i;
    const trailingEmptyTags = /(?:<p[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>|<div[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<\/div>|<span[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<\/span>|<br\s*\/?>|&nbsp;|\s)+$/i;
    let prev = '';
    while (prev !== s) {
      prev = s;
      s = s.replace(trailingBreakInside, '$1');
      s = s.replace(trailingEmptyTags, '').trim();
    }
    return s;
  }

  protected readFileAsBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = reader.result as string;
        const base64 = res.includes(',') ? res.split(',')[1] : res;
        resolve(base64);
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  }
}
