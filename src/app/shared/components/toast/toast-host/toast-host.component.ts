import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService, ToastType } from '../../../../core/services/toast.service';

const TOAST_ICONS: Record<ToastType, string> = {
  success: 'circle-check',
  error: 'circle-alert',
  info: 'info',
  warning: 'circle-alert',
};

@Component({
  selector: 'app-toast-host',
  templateUrl: './toast-host.component.html',
  styleUrl: './toast-host.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastHostComponent {
  readonly toastService = inject(ToastService);

  dismiss(id: number): void {
    this.toastService.dismiss(id);
  }

  iconFor(type: ToastType): string {
    return TOAST_ICONS[type];
  }
}
