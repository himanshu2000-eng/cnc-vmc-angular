import { inject, NgModule } from '@angular/core';
import { CanActivateFn, Router, RouterModule, Routes } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { GstReportComponent } from './gst-report/gst-report.component';
import { GstStatementListComponent } from './gst-statement-list/gst-statement-list.component';
import { GstStatementComponent } from './gst-statement/gst-statement.component';
import { TaxClosingEntryDetailComponent } from './tax-closing-entry-detail/tax-closing-entry-detail.component';
import { ClientPartnerLedgerComponent } from './client-partner-ledger/client-partner-ledger.component';
import { TaxRefundListComponent } from './tax-refund-list/tax-refund-list.component';
import { AdminBalanceSheetComponent } from '../admin-reporting/pages/balance-sheet/balance-sheet.component';
import { ClientProfitAndLossComponent } from './profit-and-loss/profit-and-loss.component';
import { ClientCashFlowStatementComponent } from './cash-flow-statement/cash-flow-statement.component';
import { GeneralLedgerComponent } from './general-ledger/general-ledger.component';

function reportingRouteGuard(requiredPermission: string): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);
    if (
      authService.hasPermission('is_super_user') ||
      authService.hasPermission(requiredPermission)
    ) {
      return true;
    }
    const target = authService.getDefaultReportingUrl();
    return router.createUrlTree([
      target.startsWith('/reporting') ? target : authService.getRedirectUrl() || '/profile',
    ]);
  };
}

const canAccessGstReport = reportingRouteGuard('client_manage_gst_report');
const canAccessPartnerLedger = reportingRouteGuard('client_manage_partner_ledger');

const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'day-book' },
  { path: 'gst', component: GstReportComponent, canActivate: [canAccessGstReport] },
  { path: 'gst-statements', component: GstStatementListComponent, canActivate: [canAccessGstReport] },
  { path: 'gst-statement/:id', component: GstStatementComponent, canActivate: [canAccessGstReport] },
  { path: 'gst-statement/:id/refunds', component: TaxRefundListComponent, data: { type: 'gst' }, canActivate: [canAccessGstReport] },
  { path: 'gst-statement/:id/closing-entry/:moveId', component: TaxClosingEntryDetailComponent, data: { type: 'gst' }, canActivate: [canAccessGstReport] },
  { path: 'partner-ledger', component: ClientPartnerLedgerComponent, canActivate: [canAccessPartnerLedger] },
  { path: 'balance-sheet', component: AdminBalanceSheetComponent, data: { mode: 'client' } },
  { path: 'general-ledger', component: GeneralLedgerComponent, data: { mode: 'client' } },
  { path: 'trial-balance', loadComponent: () => import('./trial-balance/trial-balance.component').then((m) => m.TrialBalanceComponent), data: { mode: 'client' } },
  { path: 'day-book', loadComponent: () => import('./day-book/day-book.component').then((m) => m.DayBookComponent), data: { mode: 'client' } },
  { path: 'profit-and-loss', component: ClientProfitAndLossComponent },
  { path: 'cash-flow-statement', component: ClientCashFlowStatementComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ReportingRoutingModule {}
