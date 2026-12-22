import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
  GetFuelStationProductStockListPayload,
  GetFuelStationProductStockListResponse,
} from './stock-moves-page.model';

@Injectable()
export class StockMovesService {
  private readonly http = inject(HttpClient);

  fuelStationProductsStockList(
    data: GetFuelStationProductStockListPayload = { page: 1, limit: 80 },
  ): Observable<GetFuelStationProductStockListResponse> {
    return this.http.post<GetFuelStationProductStockListResponse>(
      `${environment.endpointUrl}get-industry-product-stock-list`,
      data,
    );
  }
}
