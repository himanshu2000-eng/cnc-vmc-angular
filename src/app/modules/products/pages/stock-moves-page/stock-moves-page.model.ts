export interface ProductStockMoveListItem {
  id: number;
  product_id: number;
  product_name: string;
  transaction_type: string;
  quantity: number;
  reference: string;
  date: string;
}

/** POST /get-fuel-station-product-stock-list */
export interface GetFuelStationProductStockListPayload {
  product_id?: number | null;
  column?: string | null;
  limit?: number | null;
  page?: number | null;
  search_word?: string | null;
  filter?: string | null;
  date?: string | null;
}

export interface GetFuelStationProductStockListResponse {
  code?: number;
  status?: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: ProductStockMoveListItem[];
}
