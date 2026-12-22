import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subject } from 'rxjs';
import { AccessFuelStationListResponse } from './topbar.model';
@Injectable({providedIn:'root'})
export class TopbarService {
  private http=inject(HttpClient);
  fuelStationId=signal<number|null>(null);
  fuelStationChanged$=new Subject<number>();
  getAccessFuelStationList(){return this.http.get<AccessFuelStationListResponse>('/api/get-access-industry-list');}
}
