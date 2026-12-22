import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
} from '@angular/core';
import {
  buildEntityRoute,
  ENTITY_LINK_ORIGIN_KEY,
  EntityLinkOrigin,
  EntityLinkType,
} from '../../utils/entity-route.util';

@Component({
  selector: 'app-entity-link',
  standalone: false,
  templateUrl: './entity-link.component.html',
  styleUrl: './entity-link.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntityLinkComponent implements OnChanges {
  @Input({ required: true }) entity!: EntityLinkType;
  @Input() id: number | string | null | undefined;
  @Input() label: string | number | null | undefined;
  @Input() fallback = '-';
  /** Breadcrumb info: where we came from (destination page reads it from router state). */
  @Input() origin: EntityLinkOrigin | null = null;
  /** Extra router state to pass as-is (used for pages that already read their own state keys). */
  @Input() state: Record<string, unknown> | null = null;
  /** Emits when the link is activated, so containers (e.g. modals) can react before navigation. */
  @Output() linkOpened = new EventEmitter<void>();

  commands: (string | number)[] | null = null;
  linkState: Record<string, unknown> | undefined;

  ngOnChanges(): void {
    this.commands = buildEntityRoute(this.entity, this.id);
    this.linkState =
      this.origin || this.state
        ? { ...(this.state ?? {}), ...(this.origin ? { [ENTITY_LINK_ORIGIN_KEY]: this.origin } : {}) }
        : undefined;
  }

  get text(): string | number {
    return this.label || this.fallback;
  }
}
