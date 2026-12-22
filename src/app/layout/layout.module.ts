import { NgModule } from '@angular/core';
import { SharedModule } from '../shared/shared.module';

// --- Layout Components ---

import { SidebarComponent } from './components/sidebar/sidebar.component';
import { TopbarComponent } from './components/topbar/topbar.component';
import { HeaderComponent } from './components/header/header.component';
import { FooterComponent } from './components/footer/footer.component';
import { ErpLayoutComponent } from './components/erp-layout/erp-layout.component';
import { NotFoundPageComponent } from './pages/not-found/not-found-page.component';

@NgModule({
  declarations: [
    SidebarComponent,
    TopbarComponent,
    HeaderComponent,
    FooterComponent,
    ErpLayoutComponent,
    NotFoundPageComponent,
  ],
  imports: [SharedModule],
  exports: [
    HeaderComponent,
    FooterComponent,
    ErpLayoutComponent,
    NotFoundPageComponent,
  ],
})
export class LayoutModule {}
