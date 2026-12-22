import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { REPORT_INFO, type ReportInfoId } from './report-info.config';

type PopoverCapableElement = HTMLElement & {
  showPopover?: () => void;
  hidePopover?: () => void;
};

let nextReportInfoInstanceId = 0;

@Component({
  selector: 'app-report-info',
  templateUrl: './report-info.component.html',
  styleUrl: './report-info.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportInfoComponent implements OnDestroy {
  readonly reportId = input.required<ReportInfoId>();
  readonly info = computed(() => REPORT_INFO[this.reportId()]);
  readonly isOpen = signal(false);
  readonly panelId = `report-info-popover-${nextReportInfoInstanceId++}`;
  readonly supportsPopover =
    typeof HTMLElement !== 'undefined' &&
    typeof (HTMLElement.prototype as PopoverCapableElement).showPopover === 'function';

  @ViewChild('triggerButton')
  private triggerRef?: ElementRef<HTMLButtonElement>;

  @ViewChild('popoverPanel')
  private panelRef?: ElementRef<PopoverCapableElement>;

  private readonly hostRef = inject(ElementRef<HTMLElement>);
  private openTimerId?: number;
  private closeTimerId?: number;
  private positionFrameId?: number;
  private openedByHover = false;
  private pinnedByClick = false;
  private focusPanelAfterOpen = false;

  private readonly handleViewportChange = (): void => {
    if (this.isOpen()) {
      this.schedulePosition();
    }
  };

  ngOnDestroy(): void {
    this.cancelTimers();
    this.cancelPositionFrame();
    this.removeViewportListeners();
    this.hidePanel();
  }

  onTriggerClick(event: MouseEvent): void {
    this.cancelOpenTimer();

    if (this.isOpen()) {
      if (this.openedByHover) {
        // Pin a hover-opened popover instead of closing it on the first click.
        this.openedByHover = false;
        this.pinnedByClick = true;
        this.cancelCloseTimer();
        return;
      }
      this.close(true);
      return;
    }

    this.openedByHover = false;
    this.pinnedByClick = true;
    this.focusPanelAfterOpen = event.detail === 0;
    this.open();
  }

  onTriggerPointerEnter(event: PointerEvent): void {
    if (!this.isHoverPointer(event) || !this.canHover()) {
      return;
    }

    this.cancelCloseTimer();
    if (this.isOpen()) {
      return;
    }

    this.cancelOpenTimer();
    this.openTimerId = window.setTimeout(() => {
      this.openTimerId = undefined;
      this.openedByHover = true;
      this.pinnedByClick = false;
      this.open();
    }, 140);
  }

  onTriggerPointerLeave(event: PointerEvent): void {
    if (!this.isHoverPointer(event)) {
      return;
    }
    this.cancelOpenTimer();
    this.scheduleHoverClose();
  }

  onPanelPointerEnter(): void {
    this.cancelCloseTimer();
  }

  onPanelPointerLeave(event: PointerEvent): void {
    if (!this.isHoverPointer(event)) {
      return;
    }
    this.scheduleHoverClose();
  }

  close(returnFocus = false): void {
    if (!this.isOpen()) {
      return;
    }

    this.cancelTimers();
    this.cancelPositionFrame();

    const panel = this.panelRef?.nativeElement;
    const focusWasInsidePanel = !!panel && panel.contains(document.activeElement);

    this.hidePanel();
    this.isOpen.set(false);
    this.openedByHover = false;
    this.pinnedByClick = false;
    this.focusPanelAfterOpen = false;
    this.removeViewportListeners();

    if (returnFocus || focusWasInsidePanel) {
      this.triggerRef?.nativeElement.focus({ preventScroll: true });
    }
  }

  @HostListener('document:pointerdown', ['$event'])
  onDocumentPointerDown(event: Event): void {
    if (!this.isOpen()) {
      return;
    }

    const target = event.target;
    if (target instanceof Node && !this.hostRef.nativeElement.contains(target)) {
      this.close();
    }
  }

  @HostListener('document:focusin', ['$event'])
  onDocumentFocusIn(event: Event): void {
    if (!this.isOpen()) {
      return;
    }

    const target = event.target;
    if (target instanceof Node && !this.hostRef.nativeElement.contains(target)) {
      this.close();
    }
  }

  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !this.isOpen()) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    this.close(true);
  }

  private open(): void {
    if (this.isOpen()) {
      return;
    }

    this.cancelCloseTimer();
    this.isOpen.set(true);
    this.addViewportListeners();
    this.schedulePosition();
  }

  private schedulePosition(): void {
    this.cancelPositionFrame();
    this.positionFrameId = window.requestAnimationFrame(() => {
      this.positionFrameId = undefined;
      this.showPanel();
      this.positionPanel();
    });
  }

  private showPanel(): void {
    const panel = this.panelRef?.nativeElement;
    if (!panel || !this.supportsPopover) {
      return;
    }

    try {
      if (!panel.matches(':popover-open')) {
        panel.showPopover?.();
      }
    } catch {
      // If the browser refuses a top-layer popover, the fixed fallback still renders.
    }
  }

  private hidePanel(): void {
    const panel = this.panelRef?.nativeElement;
    if (!panel || !this.supportsPopover) {
      return;
    }

    try {
      if (panel.matches(':popover-open')) {
        panel.hidePopover?.();
      }
    } catch {
      // Ignore teardown races while the component is being destroyed.
    }
  }

  private positionPanel(): void {
    if (!this.isOpen()) {
      return;
    }

    const trigger = this.triggerRef?.nativeElement;
    const panel = this.panelRef?.nativeElement;
    if (!trigger || !panel) {
      return;
    }

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const edge = 12;
    const gap = 10;
    const width = Math.max(0, Math.min(448, viewportWidth - edge * 2));
    const triggerRect = trigger.getBoundingClientRect();

    panel.style.width = `${width}px`;
    panel.style.maxHeight = 'none';

    const roomBelow = viewportHeight - triggerRect.bottom - gap - edge;
    const roomAbove = triggerRect.top - gap - edge;
    const placeBelow = roomBelow >= 220 || roomBelow >= roomAbove;
    const availableHeight = Math.max(96, placeBelow ? roomBelow : roomAbove);
    const maxHeight = Math.min(560, availableHeight);

    panel.style.maxHeight = `${maxHeight}px`;

    const panelHeight = Math.min(panel.offsetHeight, maxHeight);
    let left = triggerRect.left + triggerRect.width / 2 - width / 2;
    left = Math.min(Math.max(edge, left), Math.max(edge, viewportWidth - edge - width));

    let top = placeBelow ? triggerRect.bottom + gap : triggerRect.top - gap - panelHeight;
    top = Math.min(Math.max(edge, top), Math.max(edge, viewportHeight - edge - panelHeight));

    panel.style.left = `${Math.round(left)}px`;
    panel.style.top = `${Math.round(top)}px`;

    if (this.focusPanelAfterOpen) {
      this.focusPanelAfterOpen = false;
      panel.focus({ preventScroll: true });
    }
  }

  private scheduleHoverClose(): void {
    if (!this.isOpen() || this.pinnedByClick) {
      return;
    }

    this.cancelCloseTimer();
    this.closeTimerId = window.setTimeout(() => {
      this.closeTimerId = undefined;
      if (!this.pinnedByClick) {
        this.close();
      }
    }, 180);
  }

  private addViewportListeners(): void {
    window.addEventListener('resize', this.handleViewportChange, { passive: true });
    window.addEventListener('scroll', this.handleViewportChange, true);
  }

  private removeViewportListeners(): void {
    window.removeEventListener('resize', this.handleViewportChange);
    window.removeEventListener('scroll', this.handleViewportChange, true);
  }

  private canHover(): boolean {
    return window.matchMedia('(hover: hover)').matches;
  }

  private isHoverPointer(event: PointerEvent): boolean {
    return event.pointerType === 'mouse' || event.pointerType === 'pen';
  }

  private cancelOpenTimer(): void {
    if (this.openTimerId !== undefined) {
      window.clearTimeout(this.openTimerId);
      this.openTimerId = undefined;
    }
  }

  private cancelCloseTimer(): void {
    if (this.closeTimerId !== undefined) {
      window.clearTimeout(this.closeTimerId);
      this.closeTimerId = undefined;
    }
  }

  private cancelTimers(): void {
    this.cancelOpenTimer();
    this.cancelCloseTimer();
  }

  private cancelPositionFrame(): void {
    if (this.positionFrameId !== undefined) {
      window.cancelAnimationFrame(this.positionFrameId);
      this.positionFrameId = undefined;
    }
  }
}
