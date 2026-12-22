import { ChangeDetectionStrategy, Component, HostBinding, Input } from '@angular/core';

@Component({
  selector: 'app-loader',
  templateUrl: './app-loader.component.html',
  styleUrl: './app-loader.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppLoaderComponent {
  /** Centers the loader horizontally and vertically (use inside modals/sheets). */
  @Input() size: 'small' | 'medium' | 'large' = 'medium';

  @Input() centered = false;

  @HostBinding('class.app-loader--centered')
  get isCentered(): boolean {
    return this.centered;
  }
}
