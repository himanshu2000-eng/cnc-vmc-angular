import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'app-badge',
  templateUrl: './app-badge.component.html',
  styleUrl: './app-badge.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppBadgeComponent {
  @Input() variant: 'default' | 'outline' | 'success' | 'warning' | 'destructive' = 'default';
}
