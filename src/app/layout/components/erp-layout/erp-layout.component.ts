import { ChangeDetectionStrategy, Component, ViewChild, inject } from '@angular/core';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { ErpLayoutService } from './erp-layout.service';

@Component({
  selector: 'app-erp-layout',
  templateUrl: './erp-layout.component.html',
  styleUrl: './erp-layout.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErpLayoutComponent {
  @ViewChild(SidebarComponent) sidebar!: SidebarComponent;
  readonly erpLayoutService = inject(ErpLayoutService);

  readonly isSidebarOpen = this.erpLayoutService.isSidebarOpen;
  readonly bgDecorIcons = this.erpLayoutService.bgDecorIcons;

  onSidebarToggle(): void {
    this.sidebar?.toggleSidebar();
  }

  onSidebarStateChange(isOpen: boolean): void {
    this.erpLayoutService.setSidebarOpen(isOpen);
  }
}
