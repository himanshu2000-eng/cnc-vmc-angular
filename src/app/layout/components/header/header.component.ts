import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { HeaderNavLink } from '../../../core/models/layout.model';
import { HeaderService } from './header.service';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderComponent {
  private readonly router = inject(Router);
  readonly headerService = inject(HeaderService);
  readonly navLinks: HeaderNavLink[] = this.headerService.navLinks;
  readonly isMenuOpen = this.headerService.isMenuOpen;

  toggleMenu(): void {
    this.headerService.toggleMenu();
  }

  closeMenu(): void {
    this.headerService.closeMenu();
  }

  onLogoClick(event: MouseEvent): void {
    event.preventDefault();
    this.closeMenu();

    const isOnHomePage = this.router.url === '/' || this.router.url.startsWith('/#');
    if (isOnHomePage) {
      this.scrollToTop();
      return;
    }

    void this.router.navigate(['/']).then(() => this.scrollToTop());
  }

  onNavClick(event: MouseEvent, href: string): void {
    event.preventDefault();
    this.closeMenu();

    const sectionId = href.replace('#', '');
    const targetSection = document.getElementById(sectionId);

    if (targetSection) {
      targetSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    void this.router.navigate(['/']).then(() => {
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 50);
    });
  }

  goLogin(): void {
    this.closeMenu();
    void this.router.navigate(['/login']);
  }

  private scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
