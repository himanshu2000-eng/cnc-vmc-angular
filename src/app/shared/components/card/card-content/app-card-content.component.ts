import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'app-card-content',
  templateUrl: './app-card-content.component.html',
  styleUrl: './app-card-content.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppCardContentComponent {
  @Input() contentClass = '';
}
