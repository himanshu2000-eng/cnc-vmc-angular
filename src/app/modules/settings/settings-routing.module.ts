import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { GeneralSettingsComponent } from './pages/general-settings/general-settings.component';
import { MailServerSettingsComponent } from './pages/mail-server-settings/mail-server-settings.component';
import { AdminAccountSettingsComponent } from './pages/account-settings/account-settings.component';
import { AdminDocumentReportingComponent } from './pages/document-reporting/document-reporting.component';

const routes: Routes = [
  { path: '', redirectTo: 'general-settings', pathMatch: 'full' },
  { path: 'general-settings', component: GeneralSettingsComponent },
  { path: 'mail-server-settings', component: MailServerSettingsComponent },
  { path: 'accounts', component: AdminAccountSettingsComponent },
  { path: 'document-reporting', component: AdminDocumentReportingComponent },
];

@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class SettingsRoutingModule {}
