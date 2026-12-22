import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  Input,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import { combineLatest } from 'rxjs';
import { distinctUntilChanged, map, take } from 'rxjs/operators';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { extractApiErrorMessage } from '../../../../core/utils/api-error.util';
import { TopbarService } from '../../../../layout/components/topbar/topbar.service';
import {
  AdminEmailTemplateData,
  EmailReminderDirection,
  EmailTemplateNav,
  EmailTemplateScope,
  EmailTemplateTab,
  EmailTemplateVariable,
  InvoiceReminderTemplate,
} from './email-templates.model';
import { EmailTemplatesService } from './email-templates.service';

@Component({
  selector: 'app-email-templates',
  templateUrl: './email-templates.component.html',
  styleUrls: ['./email-templates.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmailTemplatesComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toastService = inject(ToastService);
  private readonly templateService = inject(EmailTemplatesService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly authService = inject(AuthService);
  private readonly topbarService = inject(TopbarService);
  private readonly modalService = inject(NgbModal);

  @Input() mode: 'admin' | 'client' = 'admin';

  @ViewChild('editorContent') editorRef!: ElementRef<HTMLDivElement>;
  @ViewChild('subjectInput') subjectInputRef!: ElementRef<HTMLDivElement>;

  readonly activeScope = signal<EmailTemplateScope>('admin');
  readonly activeTab = signal<EmailTemplateNav>('invoice');
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly isCustomized = signal(false);
  readonly viewMode = signal<'edit' | 'preview'>('edit');
  readonly isVarDropdownOpen = signal(false);
  readonly lastFocusedTarget = signal<'subject' | 'editor'>('editor');

  private loadRequestId = 0;

  readonly templateData = signal<AdminEmailTemplateData | null>(null);
  readonly variables = signal<EmailTemplateVariable[]>([]);
  readonly attachPdf = signal<boolean>(true);

  // Invoice Reminder list / editor state (multiple templates per scope).
  readonly reminderTemplates = signal<InvoiceReminderTemplate[]>([]);
  readonly reminderListLoading = signal(false);
  readonly reminderView = signal<'list' | 'form'>('list');
  readonly reminderId = signal<number | null>(null);
  readonly reminderDirection = signal<EmailReminderDirection>('after');
  readonly reminderDays = signal<number>(3);
  readonly reminderSaving = signal(false);

  readonly reminderScheduleText = computed(() => {
    const days = this.reminderDays();
    if (days === 0) {
      return 'On due date';
    }
    return `${days} day${days === 1 ? '' : 's'} ${this.reminderDirection()} due date`;
  });

  readonly isReminderList = computed(() => this.activeTab() === 'reminders' && this.reminderView() === 'list');
  readonly templateTab = computed<EmailTemplateTab>(() => {
    const tab = this.activeTab();
    return tab === 'reminders' ? 'invoice' : tab;
  });

  // Formatting state signals for toolbar active highlights
  readonly isBold = signal<boolean>(false);
  readonly isItalic = signal<boolean>(false);
  readonly isUnderline = signal<boolean>(false);
  readonly isList = signal<boolean>(false);
  readonly isAlignLeft = signal<boolean>(false);
  readonly isAlignCenter = signal<boolean>(false);
  readonly fontSize = signal<string>('3');

  private savedEditorRange: Range | null = null;
  private savedSubjectRange: Range | null = null;
  private pendingBoldPill: HTMLElement | null = null;
  private pendingBoldPillCursor: { container: Node; offset: number } | null = null;

  private readonly onSelectionChange = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const node = sel.anchorNode;
    if (node && this.editorRef?.nativeElement?.contains(node)) {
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

  ngOnInit(): void {
    document.addEventListener('selectionchange', this.onSelectionChange);
    this.destroyRef.onDestroy(() => {
      document.removeEventListener('selectionchange', this.onSelectionChange);
    });

    if (this.mode === 'client') {
      this.activeScope.set('client');
      this.topbarService.industryChanged$
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
          this.loadEmailTemplate(this.templateTab(), 'client');
        });
      this.loadEmailTemplate(this.templateTab(), 'client');
      return;
    }

    combineLatest([this.route.paramMap, this.route.queryParamMap])
      .pipe(
        map(([params, queryParams]) => {
          const tabParam = params.get('tab');
          const tab: EmailTemplateNav =
            tabParam === 'invoice' || tabParam === 'bill' || tabParam === 'payment' || tabParam === 'overdue' || tabParam === 'reminders'
              ? tabParam
              : 'invoice';
          const scopeParam = queryParams.get('scope');
          const scope: EmailTemplateScope =
            scopeParam === 'admin' || scopeParam === 'client' ? scopeParam : 'admin';
          return { tab, scope };
        }),
        distinctUntilChanged((a, b) => a.tab === b.tab && a.scope === b.scope),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ tab, scope }) => {
        this.activeTab.set(tab);
        this.activeScope.set(scope);
        if (tab === 'reminders') {
          this.loadReminderTemplates(scope);
        } else {
          this.loadEmailTemplate(tab, scope);
        }
      });
  }

  setScope(scope: EmailTemplateScope): void {
    if (this.activeScope() === scope) return;
    this.activeScope.set(scope);
    const tab =
      scope === 'admin' && this.activeTab() === 'overdue' ? 'invoice' : this.activeTab();
    void this.router.navigate(['/master-data/email-templates', tab], {
      queryParams: { scope },
    });
  }

  setTab(tab: EmailTemplateNav): void {
    if (this.activeTab() === tab) return;
    this.activeTab.set(tab);
    if (this.mode === 'client') {
      if (tab === 'reminders') {
        this.loadReminderTemplates('client');
      } else {
        this.loadEmailTemplate(tab, 'client');
      }
      return;
    }
    void this.router.navigate(['/master-data/email-templates', tab], {
      queryParams: { scope: this.activeScope() },
    });
  }

  loadReminderTemplates(scope: EmailTemplateScope = this.activeScope()): void {
    this.reminderView.set('list');
    this.reminderListLoading.set(true);
    this.templateService
      .getInvoiceReminderTemplates({
        template_scope: scope,
        industry_id: this.mode === 'client' ? this.getActiveIndustryId() : null,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.reminderListLoading.set(false);
          if (res?.status && res.data) {
            this.reminderTemplates.set(res.data.templates || []);
            this.variables.set(res.data.available_variables || []);
          } else {
            this.reminderTemplates.set([]);
            this.toastService.error(res?.message || 'Failed to load invoice reminders');
          }
          this.cdr.markForCheck();
        },
        error: (err: unknown) => {
          this.reminderListLoading.set(false);
          this.reminderTemplates.set([]);
          this.toastService.error(extractApiErrorMessage(err, 'Failed to load invoice reminders'));
          this.cdr.markForCheck();
        },
      });
  }

  openReminderForm(template?: InvoiceReminderTemplate): void {
    this.reminderId.set(template?.id ?? null);
    this.reminderDirection.set(template?.reminder_direction ?? 'after');
    this.reminderDays.set(template?.days_offset ?? 3);
    this.attachPdf.set(template?.attach_pdf ?? true);
    this.reminderView.set('form');
    this.viewMode.set('edit');
    this.cdr.detectChanges();

    this.applyTemplateToEditor({
      id: template?.id ?? 0,
      type: 'invoice',
      template_scope: this.activeScope(),
      name: template?.name ?? 'Invoice Reminder',
      subject: template?.subject ?? 'Reminder: Invoice {{invoice_number}} is due on {{due_date}}',
      body_html:
        template?.body_html ??
        '<p>Dear {{customer_name}},</p><p>This is a friendly reminder that invoice {{invoice_number}} dated {{invoice_date}} is due on {{due_date}}.</p><p>Outstanding amount: {{due_amount}}</p><p>Please arrange the payment at your earliest convenience.</p><p>Thank you,<br>{{industry_name}}</p>',
      attach_pdf: template?.attach_pdf ?? true,
      available_variables: this.variables(),
    });
    this.cdr.markForCheck();
  }

  closeReminderForm(): void {
    this.reminderView.set('list');
    this.reminderId.set(null);
    this.savedEditorRange = null;
    this.savedSubjectRange = null;
  }

  onReminderDirectionChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.reminderDirection.set(select?.value === 'before' ? 'before' : 'after');
  }

  onReminderDaysInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = Number(input?.value);
    if (!Number.isFinite(value)) {
      this.reminderDays.set(0);
      return;
    }
    this.reminderDays.set(Math.max(0, Math.min(365, Math.trunc(value))));
  }

  saveReminderTemplate(): void {
    if (this.reminderSaving()) return;

    const days = Number(this.reminderDays());
    if (!Number.isInteger(days) || days < 0 || days > 365) {
      this.toastService.error('Reminder days must be a whole number between 0 and 365');
      return;
    }

    const subjectEl = this.subjectInputRef?.nativeElement;
    const editor = this.editorRef?.nativeElement;
    const subjectRaw = subjectEl ? this.extractTokensFromHtml(subjectEl) : '';
    const bodyHtml = editor ? this.serializeEditorBody(editor) : '';

    if (!subjectRaw.trim()) {
      this.toastService.error('Subject line cannot be empty');
      return;
    }

    if (!bodyHtml.trim()) {
      this.toastService.error('Email body cannot be empty');
      return;
    }

    this.reminderSaving.set(true);
    this.templateService
      .saveInvoiceReminderTemplate({
        id: this.reminderId(),
        template_scope: this.activeScope(),
        industry_id: this.mode === 'client' ? this.getActiveIndustryId() : null,
        reminder_direction: this.reminderDirection(),
        days_offset: days,
        subject: subjectRaw.trim(),
        body_html: bodyHtml,
        attach_pdf: this.attachPdf(),
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.reminderSaving.set(false);
          if (res?.status) {
            this.toastService.success(res.message || 'Invoice reminder saved successfully');
            this.closeReminderForm();
            this.loadReminderTemplates();
          } else {
            this.toastService.error(res?.message || 'Failed to save invoice reminder');
          }
        },
        error: (err: unknown) => {
          this.reminderSaving.set(false);
          this.toastService.error(extractApiErrorMessage(err, 'Failed to save invoice reminder'));
        },
      });
  }

  openDeleteReminderConfirm(template: InvoiceReminderTemplate): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Invoice Reminder?';
    modalRef.componentInstance.message = `This will deactivate the "${this.reminderScheduleLabel(template)}" reminder template.`;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.result
      .then((confirmed) => {
        if (confirmed) {
          this.deleteReminderTemplate(template);
        }
      })
      .catch(() => undefined);
  }

  reminderScheduleLabel(template: InvoiceReminderTemplate): string {
    const days = Number(template.days_offset ?? 0);
    if (days === 0) {
      return 'On due date';
    }
    const direction = template.reminder_direction === 'before' ? 'before' : 'after';
    return `${days} day${days === 1 ? '' : 's'} ${direction} due date`;
  }

  private deleteReminderTemplate(template: InvoiceReminderTemplate): void {
    this.templateService
      .deleteInvoiceReminderTemplate({
        id: template.id,
        template_scope: this.activeScope(),
        industry_id: this.mode === 'client' ? this.getActiveIndustryId() : null,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (res?.status) {
            this.toastService.success(res.message || 'Invoice reminder deleted successfully');
            this.loadReminderTemplates();
          } else {
            this.toastService.error(res?.message || 'Failed to delete invoice reminder');
          }
        },
        error: (err: unknown) => {
          this.toastService.error(extractApiErrorMessage(err, 'Failed to delete invoice reminder'));
        },
      });
  }

  private getActiveIndustryId(): number | null {
    return this.authService.getStoredIndustryId() || this.topbarService.industryId();
  }

  loadEmailTemplate(
    type: EmailTemplateTab,
    templateScope: EmailTemplateScope = this.activeScope(),
    forceSystemDefault = false,
  ): void {
    const requestId = ++this.loadRequestId;
    this.isLoading.set(true);
    this.templateData.set(null);
    const request$ =
      this.mode === 'client'
        ? this.templateService.getClientEmailTemplate({
            type,
            industry_id: this.getActiveIndustryId(),
            force_system_default: forceSystemDefault,
          })
        : this.templateService.getAdminEmailTemplate({
            type,
            template_scope: templateScope,
          });

    request$
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (requestId !== this.loadRequestId) return;
          this.isLoading.set(false);
          if (res?.status && res.data) {
            this.templateData.set(res.data);
            this.applyTemplateToEditor(res.data);
            if (forceSystemDefault) {
              this.toastService.success('Global default template loaded');
            }
          } else {
            this.toastService.error(res?.message || 'Failed to load email template');
          }
        },
        error: (err: unknown) => {
          if (requestId !== this.loadRequestId) return;
          this.isLoading.set(false);
          this.toastService.error(extractApiErrorMessage(err, 'Failed to load email template'));
        },
      });
  }

  reloadTemplate(): void {
    const data = this.templateData();
    if (!data) {
      this.loadEmailTemplate(this.templateTab(), this.activeScope());
      return;
    }

    this.closeDropdown();
    this.applyTemplateToEditor(data);
  }

  private applyTemplateToEditor(data: AdminEmailTemplateData): void {
    this.isCustomized.set(Boolean(data.is_customized));
    this.variables.set(data.available_variables || []);
    this.attachPdf.set(data.attach_pdf ?? true);
    this.savedEditorRange = null;
    this.savedSubjectRange = null;
    this.pendingBoldPill = null;
    this.pendingBoldPillCursor = null;
    this.cdr.detectChanges();

    const subHtml = this.convertTokensToPills(data.subject || '');
    const bodyHtml = this.convertTokensToPills(data.body_html || '');

    if (this.subjectInputRef?.nativeElement) {
      this.subjectInputRef.nativeElement.innerHTML = subHtml;
      this.ensureTrailingTextNode(this.subjectInputRef.nativeElement);
    }

    if (this.editorRef?.nativeElement) {
      this.editorRef.nativeElement.innerHTML = bodyHtml;
      this.ensureTrailingTextNode(this.editorRef.nativeElement);
    }

    this.updateFormattingState();
    this.cdr.markForCheck();
  }

  setViewMode(mode: 'edit' | 'preview'): void {
    this.viewMode.set(mode);
    this.closeDropdown();
  }

  toggleVarDropdown(event: Event): void {
    event.stopPropagation();
    this.isVarDropdownOpen.update((v) => !v);
  }

  closeDropdown(): void {
    this.isVarDropdownOpen.set(false);
  }

  onSubjectFocus(): void {
    this.lastFocusedTarget.set('subject');
    this.recordSubjectCursor();
  }

  onEditorFocus(): void {
    this.lastFocusedTarget.set('editor');
    this.recordEditorCursor();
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
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const editor = this.editorRef?.nativeElement;
      if (editor && editor.contains(range.commonAncestorContainer)) {
        const pendingCursor = this.pendingBoldPillCursor;
        if (
          this.pendingBoldPill &&
          (!range.collapsed ||
            !pendingCursor ||
            range.startContainer !== pendingCursor.container ||
            range.startOffset !== pendingCursor.offset ||
            !editor.contains(this.pendingBoldPill))
        ) {
          this.pendingBoldPill = null;
          this.pendingBoldPillCursor = null;
        }
        this.savedEditorRange = range.cloneRange();
        this.updateFormattingState();
      }
    }
  }

  // Unified single variable insertion router (inserts pill into either Subject or Body)
  insertVariable(item: EmailTemplateVariable): void {
    const isSubject = this.lastFocusedTarget() === 'subject';
    const container = isSubject ? this.subjectInputRef?.nativeElement : this.editorRef?.nativeElement;
    let targetRange = isSubject ? this.savedSubjectRange : this.savedEditorRange;

    if (!container) return;
    container.focus();
    this.pendingBoldPill = null;
    this.pendingBoldPillCursor = null;

    const pill = this.createPillElement(item.key);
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

    // Insert spaceAfter then pill so pill comes first, spaceAfter comes right after
    targetRange.insertNode(spaceAfter);
    targetRange.insertNode(pill);

    // Position cursor cleanly in spaceAfter (right after the pill)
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
      this.pendingBoldPill = pill;
      this.pendingBoldPillCursor = { container: spaceAfter, offset: 1 };
    }

    this.closeDropdown();
  }

  private createPillElement(key: string): HTMLElement {
    const span = document.createElement('span');
    span.className = 'erp-variable';
    span.contentEditable = 'false';
    span.setAttribute('data-var', key);
    span.textContent = `{{${key}}}`;
    return span;
  }

  ensureTrailingTextNode(container: HTMLElement): void {
    if (!container) return;
    const last = container.lastChild;
    if (!last || last.nodeType !== Node.TEXT_NODE) {
      container.appendChild(document.createTextNode('\u00A0'));
    }
  }

  onContainerClick(event: MouseEvent, target: 'subject' | 'editor'): void {
    const container = target === 'subject' ? this.subjectInputRef?.nativeElement : this.editorRef?.nativeElement;
    if (!container) return;

    const clickTarget = event.target as HTMLElement;
    const pill = clickTarget.closest('.erp-variable') as HTMLElement | null;

    if (pill) {
      const currentSelection = window.getSelection();
      if (currentSelection && !currentSelection.isCollapsed && currentSelection.rangeCount > 0) {
        const currentRange = currentSelection.getRangeAt(0);
        if (container.contains(currentRange.commonAncestorContainer) && currentRange.intersectsNode(pill)) {
          if (target === 'subject') {
            this.recordSubjectCursor();
          } else {
            this.recordEditorCursor();
          }
          return;
        }
      }

      // Clicked on a variable pill:
      // Left half -> cursor placed on left side of pill
      // Right half -> cursor placed on right side of pill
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
        this.recordSubjectCursor();
      } else {
        this.pendingBoldPill = pill;
        this.pendingBoldPillCursor = { container: range.startContainer, offset: range.startOffset };
        this.recordEditorCursor();
      }
      return;
    }

    // Never hijack container clicks to the end!
    // Let browser place the cursor naturally, then record it
    setTimeout(() => {
      if (target === 'subject') {
        this.recordSubjectCursor();
      } else {
        this.recordEditorCursor();
      }
    }, 0);
  }

  onSubjectKeyDown(event: KeyboardEvent): void {
    // Prevent multi-line in subject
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
      this.handleBackspaceInEditor(event, this.editorRef?.nativeElement);
    } else if (event.key === 'Delete') {
      this.handleDeleteInEditor(event, this.editorRef?.nativeElement);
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
      if (beforeCursor === '' || beforeCursor === '\u200B') {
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
      if (afterCursor === '' || afterCursor === '\u200B') {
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

  execCommand(cmd: string, val: string | null = null): void {
    const editor = this.editorRef?.nativeElement;
    editor?.focus();

    let selectedPills: HTMLElement[] = [];
    let shouldBoldPills = false;
    let hasEditableTextSelection = false;

    if (cmd === 'bold' && editor) {
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        if (range.collapsed) {
          const pendingCursor = this.pendingBoldPillCursor;
          if (
            this.pendingBoldPill &&
            pendingCursor &&
            editor.contains(this.pendingBoldPill) &&
            range.startContainer === pendingCursor.container &&
            range.startOffset === pendingCursor.offset
          ) {
            selectedPills = [this.pendingBoldPill];
          }
        } else if (editor.contains(range.commonAncestorContainer)) {
          selectedPills = Array.from(editor.querySelectorAll<HTMLElement>('.erp-variable')).filter((pill) =>
            range.intersectsNode(pill),
          );
        }

        if (selectedPills.length > 0) {
          const selectedContent = range.collapsed ? document.createDocumentFragment() : range.cloneContents();
          selectedContent.querySelectorAll('.erp-variable').forEach((pill) => pill.remove());
          hasEditableTextSelection = Boolean(selectedContent.textContent?.replace(/\u00a0/g, ' ').trim());
          shouldBoldPills = hasEditableTextSelection
            ? !document.queryCommandState('bold')
            : !selectedPills.every((pill) => this.isVariableChipBold(pill));
        }
      }
    }

    if (selectedPills.length === 0 || hasEditableTextSelection) {
      document.execCommand(cmd, false, val ?? undefined);
    }

    selectedPills.forEach((pill) => this.setVariableChipBold(pill, shouldBoldPills));
    const selection = window.getSelection();
    if (this.pendingBoldPill && selectedPills.includes(this.pendingBoldPill) && selection?.rangeCount) {
      const range = selection.getRangeAt(0);
      if (range.collapsed && editor?.contains(range.commonAncestorContainer)) {
        this.pendingBoldPillCursor = { container: range.startContainer, offset: range.startOffset };
      }
    }
    this.recordEditorCursor();
    this.updateFormattingState();
  }

  private isVariableChipBold(pill: HTMLElement): boolean {
    return Boolean(pill.parentElement?.closest('strong, b'));
  }

  private setVariableChipBold(pill: HTMLElement, bold: boolean): void {
    const boldWrapper = pill.parentElement?.closest('strong, b') as HTMLElement | null;

    if (bold) {
      if (boldWrapper) return;
      const wrapper = document.createElement('strong');
      pill.replaceWith(wrapper);
      wrapper.appendChild(pill);
      return;
    }

    if (!boldWrapper) return;

    const parent = boldWrapper.parentNode;
    if (!parent) return;

    const split = this.splitBoldWrapperAtChip(boldWrapper, pill);
    if (!split) return;
    if (split.before) parent.insertBefore(split.before, boldWrapper);
    parent.insertBefore(pill, boldWrapper);
    if (split.after) parent.insertBefore(split.after, boldWrapper);
    parent.removeChild(boldWrapper);
  }

  private splitBoldWrapperAtChip(
    wrapper: HTMLElement,
    pill: HTMLElement,
  ): { before: HTMLElement | null; after: HTMLElement | null } | null {
    const children = Array.from(wrapper.childNodes);
    const chipBranch = children.find(
      (child) => child === pill || (child instanceof HTMLElement && child.contains(pill)),
    );
    if (!chipBranch) return null;

    const before = wrapper.cloneNode(false) as HTMLElement;
    const after = wrapper.cloneNode(false) as HTMLElement;
    let passedChip = false;

    for (const child of children) {
      if (child === chipBranch) {
        if (child !== pill) {
          const nestedSplit = this.splitBoldWrapperAtChip(child as HTMLElement, pill);
          if (!nestedSplit) return null;
          if (nestedSplit.before) before.appendChild(nestedSplit.before);
          if (nestedSplit.after) after.appendChild(nestedSplit.after);
        }
        wrapper.removeChild(child);
        passedChip = true;
      } else if (passedChip) {
        after.appendChild(child);
      } else {
        before.appendChild(child);
      }
    }

    return {
      before: before.childNodes.length > 0 ? before : null,
      after: after.childNodes.length > 0 ? after : null,
    };
  }

  onFontSizeChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const size = select?.value || '3';
    this.fontSize.set(size);
    this.execCommand('fontSize', size);
  }

  updateFormattingState(): void {
    if (this.viewMode() !== 'edit') return;
    try {
      this.isBold.set(document.queryCommandState('bold'));
      this.isItalic.set(document.queryCommandState('italic'));
      this.isUnderline.set(document.queryCommandState('underline'));
      this.isList.set(document.queryCommandState('insertUnorderedList'));
      this.isAlignLeft.set(document.queryCommandState('justifyLeft'));
      this.isAlignCenter.set(document.queryCommandState('justifyCenter'));

      const sizeVal = document.queryCommandValue('fontSize');
      if (sizeVal) {
        if (sizeVal === '1' || sizeVal === '2') {
          this.fontSize.set('2');
        } else if (sizeVal === '4' || sizeVal === '5') {
          this.fontSize.set('5');
        } else if (sizeVal === '6' || sizeVal === '7') {
          this.fontSize.set('7');
        } else {
          this.fontSize.set('3');
        }
      }
    } catch {
      // Ignore errors if queryCommandState is unavailable
    }
  }

  toggleAttachPdf(): void {
    this.attachPdf.update((v) => !v);
  }

  saveTemplate(): void {
    if (this.isSaving()) return;

    const subjectEl = this.subjectInputRef?.nativeElement;
    const editor = this.editorRef?.nativeElement;

    const subjectRaw = subjectEl ? this.extractTokensFromHtml(subjectEl) : '';
    const bodyHtml = editor ? this.serializeEditorBody(editor) : (this.templateData()?.body_html || '');

    if (!subjectRaw.trim()) {
      this.toastService.error('Subject line cannot be empty');
      return;
    }

    if (!bodyHtml.trim()) {
      this.toastService.error('Email body cannot be empty');
      return;
    }

    const trimmedSubject = subjectRaw.trim();
    const attachPdfSnapshot = this.attachPdf();

    this.isSaving.set(true);
    const save$ =
      this.mode === 'client'
        ? this.templateService.saveOwnerDefaultEmailTemplate({
            template_type: this.templateTab(),
            industry_id: this.getActiveIndustryId(),
            subject: trimmedSubject,
            body_html: bodyHtml,
            attach_pdf: attachPdfSnapshot,
          })
        : this.templateService.saveAdminEmailTemplate({
            type: this.templateTab(),
            template_scope: this.activeScope(),
            subject: trimmedSubject,
            body_html: bodyHtml,
            attach_pdf: attachPdfSnapshot,
          });

    save$
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSaving.set(false);
          if (res?.status) {
            this.templateData.update((current) =>
              current
                ? {
                    ...current,
                    subject: trimmedSubject,
                    body_html: bodyHtml,
                    attach_pdf: attachPdfSnapshot,
                    ...(this.mode === 'client' ? { is_customized: true } : {}),
                  }
                : current,
            );
            if (this.mode === 'client') {
              this.isCustomized.set(true);
            }
            this.toastService.success(res.message || 'Email template saved successfully');
          } else {
            this.toastService.error(res?.message || 'Failed to save email template');
          }
        },
        error: (err: unknown) => {
          this.isSaving.set(false);
          this.toastService.error(extractApiErrorMessage(err, 'Failed to save email template'));
        },
      });
  }

  // Convert {{token}} into visual pills when loading into Subject or Editor
  private convertTokensToPills(text: string): string {
    if (!text) return '';
    let result = text;
    for (const v of this.variables()) {
      const pillHtml = `<span class="erp-variable" contenteditable="false" data-var="${v.key}">{{${v.key}}}</span>&nbsp;`;
      result = result.split(`{{${v.key}}}`).join(pillHtml);
      result = result.split(`{{ ${v.key} }}`).join(pillHtml);
    }
    return result;
  }

  // Serialize body HTML turning pills back into {{token}}
  private serializeEditorBody(editor: HTMLElement): string {
    const clone = editor.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.erp-variable').forEach((pill) => {
      const key = pill.getAttribute('data-var') || '';
      pill.replaceWith(`{{${key}}}`);
    });
    return clone.innerHTML;
  }

  // Extract pure text with {{token}} when saving or previewing
  private extractTokensFromHtml(element: HTMLElement): string {
    const clone = element.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.erp-variable').forEach((pill) => {
      const key = pill.getAttribute('data-var') || '';
      pill.replaceWith(`{{${key}}}`);
    });
    return (clone.textContent || '').replace(/\u00A0/g, ' ').trim();
  }

  renderPreviewSubject(): string {
    const subjectEl = this.subjectInputRef?.nativeElement;
    let subject = subjectEl ? this.extractTokensFromHtml(subjectEl) : '';
    for (const v of this.variables()) {
      const sample = v.sample || `[${v.label}]`;
      subject = subject.split(`{{${v.key}}}`).join(sample);
      subject = subject.split(`{{ ${v.key} }}`).join(sample);
    }
    return subject;
  }

  renderPreviewBody(): string {
    const editor = this.editorRef?.nativeElement;
    let html = editor ? this.serializeEditorBody(editor) : '';
    for (const v of this.variables()) {
      const sample = v.sample || `[${v.label}]`;
      html = html.split(`{{${v.key}}}`).join(`<span class="preview-badge">${sample}</span>`);
      html = html.split(`{{ ${v.key} }}`).join(`<span class="preview-badge">${sample}</span>`);
    }
    return html;
  }

  getRecipientSample(): string {
    const list = this.variables();
    const emailVar = list.find((v) => v.key.endsWith('_email'));
    return emailVar?.sample || 'recipient@example.com';
  }
}
