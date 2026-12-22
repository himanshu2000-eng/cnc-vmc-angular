import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { type LucideIconData } from '@lucide/angular';
import { APP_ICON_MAP, type AppIconName } from './app-icon.map';

@Component({
  selector: 'app-icon',
  templateUrl: './app-icon.component.html',
  styleUrl: './app-icon.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppIconComponent {
  @Input() name = 'fuel';
  @Input() size: number | string = 24;

  get icon(): LucideIconData {
    return APP_ICON_MAP[this.name as AppIconName] ?? APP_ICON_MAP.fuel;
  }
}
