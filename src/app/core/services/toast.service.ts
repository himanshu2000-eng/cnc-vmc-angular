import { Injectable, signal } from '@angular/core';

import {
  ToastMessage,
  ToastType,
} from '../models/common.model';

export type { ToastMessage, ToastType };

// --- Toast Service ---

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private nextId = 1;
  private readonly toastsSignal = signal<ToastMessage[]>([]);
  readonly toasts = this.toastsSignal.asReadonly();

  success(text: string): void {
    this.push('success', text);
  }

  error(text: string): void {
    this.push('error', text);
  }

  info(text: string): void {
    this.push('info', text);
  }

  warning(text: string): void {
    this.push('warning', text);
  }

  dismiss(id: number): void {
    this.toastsSignal.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }

  private push(type: ToastType, text: string): void {
    const message = text?.trim();
    if (!message) return;

    const toast: ToastMessage = { id: this.nextId++, type, text: message };
    this.toastsSignal.update((toasts) => [...toasts, toast]);
    setTimeout(() => this.dismiss(toast.id), 3500);
  }
}
