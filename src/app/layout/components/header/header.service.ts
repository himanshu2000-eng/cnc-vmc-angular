import { Injectable, signal } from '@angular/core';
import { HeaderNavLink } from '../../../core/models/layout.model';

@Injectable({
  providedIn: 'root',
})
export class HeaderService {
  readonly navLinks: HeaderNavLink[] = [
    { label: 'Features', href: '#features' },
    { label: 'Dashboard', href: '#dashboard' },
    { label: 'Pricing', href: '#pricing' },
    { label: 'Contact', href: '#contact' },
  ];

  readonly isMenuOpen = signal(false);

  toggleMenu(): void {
    this.isMenuOpen.update((isOpen) => !isOpen);
  }

  closeMenu(): void {
    this.isMenuOpen.set(false);
  }
}
