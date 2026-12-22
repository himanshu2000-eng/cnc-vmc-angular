import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { DayBookReport } from './day-book.model';

@Injectable({ providedIn: 'root' })
export class DayBookService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.APIUrl + '/reports/day-book';

  report(body: Record<string, unknown>): Observable<DayBookReport> {
    return this.http.post<DayBookReport>(this.base, body);
  }

  export(body: Record<string, unknown>): Observable<Blob> {
    return this.http.post(this.base + '/export', body, { responseType: 'blob' });
  }
}
