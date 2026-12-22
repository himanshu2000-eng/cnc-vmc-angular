import { NgModule } from '@angular/core';
import { NgbDropdownModule } from '@ng-bootstrap/ng-bootstrap';
import { SharedModule } from '../../shared/shared.module';
import { AccountingRoutingModule } from './accounting-routing.module';
import { AdminChartOfAccountsComponent } from './pages/chart-of-accounts/chart-of-accounts.component';
import { AddEditAdminChartOfAccountsComponent } from './pages/chart-of-accounts/add-edit-chart-of-accounts/add-edit-chart-of-accounts.component';
import { AdminChartOfAccountsService } from './pages/chart-of-accounts/chart-of-accounts.service';
import { AdminJournalEntriesComponent } from './pages/journal-entries/journal-entries.component';
import { AddEditAdminJournalEntryModalComponent } from './pages/journal-entries/add-edit-journal-entry-modal/add-edit-journal-entry-modal.component';
import { AdminJournalEntryDetailComponent } from './pages/journal-entries/journal-entry-detail/journal-entry-detail.component';

@NgModule({
  declarations: [
    AdminChartOfAccountsComponent,
    AddEditAdminChartOfAccountsComponent,
    AdminJournalEntriesComponent,
    AddEditAdminJournalEntryModalComponent,
    AdminJournalEntryDetailComponent,
  ],
  imports: [SharedModule, NgbDropdownModule, AccountingRoutingModule],
  providers: [AdminChartOfAccountsService],
})
export class AccountingModule {}
