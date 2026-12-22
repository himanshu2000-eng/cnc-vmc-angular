import { Injectable, signal } from '@angular/core';
import { BgDecorIcon } from '../../../core/models/layout.model';

@Injectable({
  providedIn: 'root',
})
export class ErpLayoutService {
  readonly isSidebarOpen = signal(false);

  readonly bgDecorIcons: BgDecorIcon[] = [
    // Row 1 (Upper)
    { src: '/assets/layout/factory.svg', top: '8%', left: '3%', size: 78, rotation: -10, opacity: 0.12 },
    { src: '/assets/layout/gear.svg', top: '12%', left: '19%', size: 72, rotation: 0, opacity: 0.11 },
    { src: '/assets/layout/conveyor-box.svg', top: '18%', left: '33%', size: 74, rotation: -10, opacity: 0.12 },
    { src: '/assets/layout/warehouse.svg', top: '8%', left: '48%', size: 78, rotation: 6, opacity: 0.12 },
    { src: '/assets/layout/gear.svg', top: '12%', left: '67%', size: 72, rotation: 0, opacity: 0.11 },
    { src: '/assets/layout/factory.svg', top: '10%', left: '90%', size: 78, rotation: 10, opacity: 0.12 },

    // Row 2 (Middle)
    { src: '/assets/layout/conveyor-box.svg', top: '44%', left: '9%', size: 74, rotation: 12, opacity: 0.12 },
    { src: '/assets/layout/warehouse.svg', top: '48%', left: '53%', size: 84, rotation: 0, opacity: 0.11 },
    { src: '/assets/layout/gear.svg', top: '42%', left: '79%', size: 72, rotation: -12, opacity: 0.12 },

    // Row 3 (Bottom)
    { src: '/assets/layout/factory.svg', top: '76%', left: '4%', size: 78, rotation: -10, opacity: 0.12 },
    { src: '/assets/layout/gear.svg', top: '72%', left: '26%', size: 72, rotation: 0, opacity: 0.11 },
    { src: '/assets/layout/conveyor-box.svg', top: '80%', left: '45%', size: 74, rotation: 0, opacity: 0.12 },
    { src: '/assets/layout/warehouse.svg', top: '78%', left: '69%', size: 78, rotation: 8, opacity: 0.12 },
    { src: '/assets/layout/factory.svg', top: '74%', left: '90%', size: 76, rotation: 0, opacity: 0.11 },
  ];

  setSidebarOpen(isOpen: boolean): void {
    this.isSidebarOpen.set(isOpen);
  }
}
