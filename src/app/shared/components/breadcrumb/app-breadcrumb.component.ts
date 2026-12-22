import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  computed,
  contentChildren,
} from '@angular/core';
import { HistoryButtonComponent } from '../history-button/history-button.component';

@Component({
  selector: 'app-breadcrumb',
  templateUrl: './app-breadcrumb.component.html',
  styleUrl: './app-breadcrumb.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppBreadcrumbComponent {
  @Input() iconSrc = '';
  @Input() iconAlt = '';
  @Input() iconName = '';
  @Input() label = '';
  @Input() middle: string | null | undefined = '';
  @Input() after: string | null | undefined = '';
  @Input() subAfter: string | null | undefined = '';
  @Input() itemAfter: string | null | undefined = '';
  @Input() detail: string | null | undefined = '';
  @Input() backAriaLabel = 'Go back';
  @Input() bordered = false;
  @Input() showHistory = true;
  @Input() historyEntityTypes?: string[];
  @Input() historyRecordId?: number | null;
  @Input() historyTitle?: string;

  /** Page-provided history buttons replace the built-in one to avoid duplicates. */
  private readonly projectedHistoryButtons = contentChildren(HistoryButtonComponent, {
    descendants: true,
  });
  readonly hasProjectedHistory = computed(() => this.projectedHistoryButtons().length > 0);

  @Output() navigate = new EventEmitter<void>();
  @Output() middleNavigate = new EventEmitter<void>();
  @Output() afterNavigate = new EventEmitter<void>();
  @Output() subAfterNavigate = new EventEmitter<void>();
  @Output() itemAfterNavigate = new EventEmitter<void>();
}
