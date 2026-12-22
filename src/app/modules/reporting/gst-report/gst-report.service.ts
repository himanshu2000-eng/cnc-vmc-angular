import { Injectable } from '@angular/core';
import { VatReportService } from '../vat-report/vat-report.service';

@Injectable({
  providedIn: 'root',
})
export class GstReportService extends VatReportService {
  protected override readonly reportType: string = 'gst';
}
