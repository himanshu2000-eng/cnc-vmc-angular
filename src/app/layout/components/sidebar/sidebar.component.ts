import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, HostListener, OnInit, Output, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';
import { NavGroup, NavItem } from '../../../core/models/layout.model';
import { SidebarService } from './sidebar.service';
import { AuthService } from '../../../core/services/auth.service';
import { TopbarService } from '../topbar/topbar.service';
import { type AppIconName } from '../../../shared/components/icon/app-icon.map';

@Component({
  selector: 'app-sidebar',
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly topbarService = inject(TopbarService);
  private readonly authService = inject(AuthService);
  private readonly sidebarService = inject(SidebarService);

  @Output() sidebarStateChange = new EventEmitter<boolean>();

  readonly isMobileOpen = signal(false);
  readonly isManualOpen = signal(false);
  readonly isHovered = signal(false);
  readonly isCollapsed = computed(() => {
    if (this.isMobileOpen()) {
      return false;
    }
    return !this.isManualOpen() && !this.isHovered();
  });
  private readonly expandedItemPaths = signal<Set<string>>(new Set());
  private readonly selectedIndustryId = signal<number | null>(null);
  private readonly currentUrl = signal('');

  readonly navGroups = computed<NavGroup[]>(() => {
    const userType = this.authService.currentUser()?.type?.toLowerCase().trim();
    const isAdminUser = userType === 'admin';
    const isClientUser = userType === 'client';
    const isSuperUser = this.authService.hasPermission('is_super_user');
    const industryId = Number(this.selectedIndustryId());
    const hasIndustry = Number.isFinite(industryId) && industryId > 0;
    const showAdminNavigation = isAdminUser || isSuperUser;
    const showClientNavigation = isClientUser || (isAdminUser && hasIndustry);
    const canAccessAllClientItems = isAdminUser || isSuperUser;
    const visibleGroups: NavGroup[] = [];

    for (const navGroup of this.sidebarService.navGroups) {
      if (navGroup.title === 'Admin' && !showAdminNavigation) {
        continue;
      }
      if (navGroup.title === 'Client' && !showClientNavigation) {
        continue;
      }

      const navItems = this.filterNavItems(navGroup.items, canAccessAllClientItems);
      if (navItems.length === 0) {
        continue;
      }

      visibleGroups.push({
        ...navGroup,
        items: navItems,
      });
    }

    return visibleGroups;
  });

  ngOnInit(): void {
    this.currentUrl.set(this.router.url);
    this.syncExpandedFromUrl(this.router.url);

    // BehaviorSubject replays the selected station for initial render and updates
    // the complete Client navigation group whenever the topbar selection changes.
    this.topbarService.selectedIndustry$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((industryId) => {
        this.selectedIndustryId.set(industryId);
      });

    const screenWidth = window.innerWidth;
    if (screenWidth <= 768) {
      this.sidebarStateChange.emit(this.isMobileOpen());
    } else {
      this.sidebarStateChange.emit(this.isManualOpen());
    }

    this.router.events.pipe(
      filter((routerEvent): routerEvent is NavigationEnd => routerEvent instanceof NavigationEnd),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((navigationEnd) => {
      this.currentUrl.set(navigationEnd.urlAfterRedirects);
      if (this.isMobileOpen()) {
        this.closeMobileSidebar();
      }
      this.syncExpandedFromUrl(navigationEnd.urlAfterRedirects);
    });
  }

  @HostListener('window:resize')
  onResize(): void {
    const screenWidth = window.innerWidth;
    if (screenWidth > 768 && this.isMobileOpen()) {
      this.isMobileOpen.set(false);
      this.sidebarStateChange.emit(this.isManualOpen());
    }
  }

  onMouseEnter(): void {
    if (this.isManualOpen() || this.isMobileOpen()) {
      return;
    }
    this.isHovered.set(true);
    this.syncExpandedFromUrl(this.currentUrl());
  }

  onMouseLeave(): void {
    if (this.isManualOpen() || this.isMobileOpen()) {
      return;
    }
    this.isHovered.set(false);
    this.closeAllExpandedItems();
  }

  toggleSidebar(): void {
    const screenWidth = window.innerWidth;

    if (screenWidth <= 768) {
      this.isMobileOpen.update((isOpen) => {
        const nextIsOpen = !isOpen;
        if (!nextIsOpen) {
          this.closeAllExpandedItems();
        }
        this.sidebarStateChange.emit(nextIsOpen);
        return nextIsOpen;
      });
    } else {
      this.isManualOpen.update((isOpen) => {
        const nextIsOpen = !isOpen;
        this.isHovered.set(false);
        if (nextIsOpen) {
          this.syncExpandedFromUrl(this.currentUrl());
        } else {
          this.closeAllExpandedItems();
        }
        this.sidebarStateChange.emit(nextIsOpen);
        return nextIsOpen;
      });
    }
  }

  closeMobileSidebar(): void {
    if (!this.isMobileOpen()) {
      return;
    }
    this.isMobileOpen.set(false);
    this.closeAllExpandedItems();
    this.sidebarStateChange.emit(false);
  }

  toggleExpand(itemPath: string): void {
    if (this.isCollapsed()) {
      this.isManualOpen.set(true);
      this.sidebarStateChange.emit(true);
      this.expandedItemPaths.set(new Set([itemPath]));
      return;
    }

    const nextExpanded = new Set(this.expandedItemPaths());
    if (nextExpanded.has(itemPath)) {
      nextExpanded.delete(itemPath);
    } else {
      nextExpanded.add(itemPath);
    }
    this.expandedItemPaths.set(nextExpanded);
  }

  isExpanded(itemPath: string): boolean {
    return this.expandedItemPaths().has(itemPath);
  }

  showNavGroupTitle(navGroup: NavGroup): boolean {
    if (!navGroup.title) {
      return false;
    }
    return this.navGroups().length > 1;
  }

  showChildLinks(navItem: NavItem): boolean {
    if (!this.isExpanded(navItem.path)) {
      return false;
    }
    return !this.isCollapsed();
  }

  isCollapsedParentActive(navItem: NavItem): boolean {
    if (!this.isCollapsed()) {
      return false;
    }
    return this.isChildActive(navItem);
  }

  isChildActive(navItem: NavItem): boolean {
    if (!navItem.children?.length) {
      return false;
    }

    // Parent items are active only when a descendant matches.
    // Do not use the parent path as a broad prefix (e.g. /accounting would
    // incorrectly stay active on unrelated nested paths).
    const currentPath = this.cleanUrl(this.currentUrl());
    return navItem.children.some((childNavItem) => this.isNavItemActive(childNavItem, currentPath));
  }

  logout(): void {
    this.authService.logout();
    void this.router.navigate(['/login']);
  }

  getIconName(iconName: string): AppIconName {
    return this.sidebarService.getIconName(iconName);
  }

  getIconPath(iconName: string): string {
    return this.sidebarService.getIconPath(iconName);
  }

  private cleanUrl(url: string): string {
    if (!url) {
      return '';
    }
    const pathWithoutQuery = url.split('?')[0];
    return pathWithoutQuery.split('#')[0];
  }

  private isSameOrChildPath(currentPath: string, menuPath: string): boolean {
    if (currentPath === menuPath) {
      return true;
    }
    return currentPath.startsWith(`${menuPath}/`);
  }

  private syncExpandedFromUrl(url: string): void {
    // Keep icon-only mode clean: do not expand child menus while collapsed.
    if (this.isCollapsed()) {
      this.closeAllExpandedItems();
      return;
    }

    const currentPath = this.cleanUrl(url);
    const nextExpanded = new Set(this.expandedItemPaths());
    for (const navGroup of this.navGroups()) {
      for (const navItem of navGroup.items) {
        this.expandActiveNavItems(navItem, currentPath, nextExpanded);
      }
    }
    this.expandedItemPaths.set(nextExpanded);
  }

  private isNavItemActive(navItem: NavItem, currentPath: string): boolean {
    if (navItem.children?.length) {
      return navItem.children.some((childNavItem) => this.isNavItemActive(childNavItem, currentPath));
    }
    return this.isSameOrChildPath(currentPath, this.cleanUrl(navItem.path));
  }

  private expandActiveNavItems(navItem: NavItem, currentPath: string, expanded: Set<string>): void {
    if (!navItem.children?.length) {
      return;
    }
    if (this.isNavItemActive(navItem, currentPath)) {
      expanded.add(navItem.path);
    }
    navItem.children.forEach((childNavItem) =>
      this.expandActiveNavItems(childNavItem, currentPath, expanded),
    );
  }

  private filterNavItems(navItems: NavItem[], canAccessAllClientItems: boolean): NavItem[] {
    const visibleNavItems: NavItem[] = [];

    for (const navItem of navItems) {
      let childNavItems: NavItem[] | undefined;
      if (navItem.children) {
        childNavItems = this.filterNavItems(navItem.children, canAccessAllClientItems);
      }

      const visibleNavItem: NavItem = {
        ...navItem,
        children: childNavItems,
      };

      if (!this.canShowNavItem(visibleNavItem, canAccessAllClientItems)) {
        continue;
      }
      if (childNavItems && childNavItems.length === 0) {
        continue;
      }
      visibleNavItems.push(visibleNavItem);
    }

    return visibleNavItems;
  }

  private canShowNavItem(navItem: NavItem, canAccessAllClientItems: boolean): boolean {
    if (navItem.permission?.startsWith('admin_manage_')) {
      return this.authService.hasPermission(navItem.permission);
    }
    if (this.authService.hasPermission('is_super_user')) {
      return true;
    }
    if (canAccessAllClientItems) {
      return true;
    }
    if (navItem.permissions?.length) {
      for (const permission of navItem.permissions) {
        if (this.authService.hasPermission(permission)) {
          return true;
        }
      }
      return false;
    }
    if (!navItem.permission) {
      return true;
    }
    return this.authService.hasPermission(navItem.permission);
  }

  private closeAllExpandedItems(): void {
    this.expandedItemPaths.set(new Set());
  }
}
