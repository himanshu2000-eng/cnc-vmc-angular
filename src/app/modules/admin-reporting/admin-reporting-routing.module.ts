import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AdminBalanceSheetComponent } from './pages/balance-sheet/balance-sheet.component';
import { AdminPartnerLedgerComponent } from './pages/partner-ledger/partner-ledger.component';
import { ClientProfitAndLossComponent } from '../reporting/profit-and-loss/profit-and-loss.component';
import { GeneralLedgerComponent } from '../reporting/general-ledger/general-ledger.component';

const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'partner-ledger' },
  { path: 'partner-ledger', component: AdminPartnerLedgerComponent },
  { path: 'balance-sheet', component: AdminBalanceSheetComponent },
  { path: 'general-ledger', component: GeneralLedgerComponent, data: { mode: 'admin' } },
  { path: 'trial-balance', loadComponent: () => import('../reporting/trial-balance/trial-balance.component').then((m) => m.TrialBalanceComponent), data: { mode: 'admin' } },
  { path: 'day-book', loadComponent: () => import('../reporting/day-book/day-book.component').then((m) => m.DayBookComponent), data: { mode: 'admin' } },
  { path: 'profit-and-loss', component: ClientProfitAndLossComponent, data: { mode: 'admin' } },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AdminReportingRoutingModule {}
