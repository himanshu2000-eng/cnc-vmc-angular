import { NgModule } from '@angular/core';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { ReactiveFormsModule } from '@angular/forms';
import {
  LucideBellOff,
  LucideBuilding2,
  LucideFuel,
  LucideGlobe,
  LucideMail,
  LucideMaximize2,
  LucideMinus,
  LucidePencil,
  LucidePlus,
  LucideRefreshCw,
  LucideRotateCw,
  LucideRoute,
  LucideSave,
  LucideShield,
  LucideX,
} from '@lucide/angular';
import { SharedModule } from '../../shared/shared.module';
import { SettingsRoutingModule } from './settings-routing.module';
import { GeneralSettingsComponent } from './pages/general-settings/general-settings.component';
import { MailServerSettingsComponent } from './pages/mail-server-settings/mail-server-settings.component';
import { SettingsService } from './pages/general-settings/general-settings.service';
import { AdminAccountSettingsComponent } from './pages/account-settings/account-settings.component';
import { AdminAccountSettingsService } from './pages/account-settings/account-settings.service';
import { AdminDocumentReportingComponent } from './pages/document-reporting/document-reporting.component';

@NgModule({
  declarations: [
    GeneralSettingsComponent,
    MailServerSettingsComponent,
    AdminAccountSettingsComponent,
    AdminDocumentReportingComponent,
  ],
  imports: [
    SharedModule,
    SettingsRoutingModule,
    DragDropModule,
    ReactiveFormsModule,
    LucideRoute,
    LucideBuilding2,
    LucideFuel,
    LucideMail,
    LucidePlus,
    LucideMinus,
    LucideX,
    LucideRotateCw,
    LucideMaximize2,
    LucideRefreshCw,
    LucideBellOff,
    LucideSave,
    LucideGlobe,
    LucideShield,
    LucidePencil,
  ],
  providers: [SettingsService, AdminAccountSettingsService],
})
export class SettingsModule {}
