import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { TrialBalanceReport } from './trial-balance.model';

@Injectable({ providedIn: 'root' })
export class TrialBalanceService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.APIUrl + '/reports/trial-balance';

  report(body: Record<string, unknown>): Observable<TrialBalanceReport> {
    return this.http.post<TrialBalanceReport>(this.base, body);
  }

  transactions(body: Record<string, unknown>): Observable<any> {
    return this.http.post<any>(this.base + '/transactions', body);
  }

  filterOptions(body: Record<string, unknown>): Observable<any> {
    return this.http.post<any>(this.base + '/filter-options', body);
  }

  export(body: Record<string, unknown>, format: 'xlsx' | 'pdf'): Observable<Blob> {
    return this.http.post(this.base + '/export', { ...body, format }, { responseType: 'blob' });
  }

  print(body: Record<string, unknown>): Observable<string> {
    return this.http.post(this.base + '/print', body, { responseType: 'text' });
  }
}
