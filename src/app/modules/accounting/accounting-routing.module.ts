import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AdminChartOfAccountsComponent } from './pages/chart-of-accounts/chart-of-accounts.component';
import { AdminJournalEntriesComponent } from './pages/journal-entries/journal-entries.component';
import { AdminJournalEntryDetailComponent } from './pages/journal-entries/journal-entry-detail/journal-entry-detail.component';

const routes: Routes = [
  { path: '', redirectTo: 'chart-of-accounts', pathMatch: 'full' },
  { path: 'chart-of-accounts', component: AdminChartOfAccountsComponent },
  { path: 'journal-entries', component: AdminJournalEntriesComponent },
  { path: 'journal-entries/details/:id', component: AdminJournalEntryDetailComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AccountingRoutingModule {}
