import { NgModule } from '@angular/core';
import { NgbDropdownModule } from '@ng-bootstrap/ng-bootstrap';
import { SharedModule } from '../../shared/shared.module';
import { ClientAccountingRoutingModule } from './client-accounting-routing.module';
import { ClientChartOfAccountsComponent } from './pages/chart-of-accounts/chart-of-accounts.component';
import { AddEditClientChartOfAccountsComponent } from './pages/chart-of-accounts/add-edit-chart-of-accounts/add-edit-chart-of-accounts.component';
import { ClientChartOfAccountsService } from './pages/chart-of-accounts/chart-of-accounts.service';
import { ClientInternalTransfersComponent } from './pages/internal-transfers/internal-transfers.component';
import { AddEditInternalTransferModalComponent } from './pages/internal-transfers/add-edit-internal-transfer-modal/add-edit-internal-transfer-modal.component';
import { InternalTransferDetailComponent } from './pages/internal-transfers/internal-transfer-detail/internal-transfer-detail.component';
import { ClientJournalEntriesComponent } from './pages/journal-entries/journal-entries.component';
import { AddEditJournalEntryModalComponent } from './pages/journal-entries/add-edit-journal-entry-modal/add-edit-journal-entry-modal.component';
import { JournalEntryDetailComponent } from './pages/journal-entries/journal-entry-detail/journal-entry-detail.component';

@NgModule({
  declarations: [
    ClientChartOfAccountsComponent,
    AddEditClientChartOfAccountsComponent,
    ClientJournalEntriesComponent,
    AddEditJournalEntryModalComponent,
    JournalEntryDetailComponent,
    ClientInternalTransfersComponent,
    AddEditInternalTransferModalComponent,
    InternalTransferDetailComponent,
  ],
  imports: [SharedModule, NgbDropdownModule, ClientAccountingRoutingModule],
  providers: [ClientChartOfAccountsService],
})
export class ClientAccountingModule {}
