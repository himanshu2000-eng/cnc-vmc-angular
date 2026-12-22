import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ClientChartOfAccountsComponent } from './pages/chart-of-accounts/chart-of-accounts.component';
import { ClientJournalEntriesComponent } from './pages/journal-entries/journal-entries.component';
import { JournalEntryDetailComponent } from './pages/journal-entries/journal-entry-detail/journal-entry-detail.component';
import { ClientInternalTransfersComponent } from './pages/internal-transfers/internal-transfers.component';
import { InternalTransferDetailComponent } from './pages/internal-transfers/internal-transfer-detail/internal-transfer-detail.component';

const routes: Routes = [
  { path: '', redirectTo: 'chart-of-accounts', pathMatch: 'full' },
  { path: 'chart-of-accounts', component: ClientChartOfAccountsComponent },
  { path: 'journal-entries', component: ClientJournalEntriesComponent },
  { path: 'journal-entries/details/:id', component: JournalEntryDetailComponent },
  { path: 'internal-transfers', component: ClientInternalTransfersComponent },
  { path: 'internal-transfers/details/:id', component: InternalTransferDetailComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ClientAccountingRoutingModule {}
