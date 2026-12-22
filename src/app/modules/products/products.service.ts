import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ProductCategoryItem {
  id: number;
  name: string;
  code?: string | null;
  parent_id?: number | null;
  income_account_id?: number | null;
  income_account_name?: string | null;
  income_account_code?: string | null;
  expense_account_id?: number | null;
  expense_account_name?: string | null;
  expense_account_code?: string | null;
  inventory_account_id?: number | null;
  inventory_account_name?: string | null;
  inventory_account_code?: string | null;
  active?: boolean;
}

export interface RetailProductItem {
  id: number;
  name: string;
  sku?: string | null;
  category_id?: number | null;
  category_name?: string | null;
  price?: number | null;
  quantity?: number | null;
  average_cost?: number | null;
  income_account_name?: string | null;
  expense_account_name?: string | null;
  inventory_account_name?: string | null;
}

@Injectable({ providedIn: 'root' })
export class ProductsService {
  private readonly http = inject(HttpClient);

  getCategoryList(search = ''): Observable<{ code: number; status: boolean; data?: ProductCategoryItem[]; total_count?: number }> {
    const trimmed = search.trim();
    const payload: { search?: string; page: number; limit: number } = { page: 1, limit: 100 };
    if (trimmed) {
      payload.search = trimmed;
    }
    return this.http.post<{ code: number; status: boolean; data?: ProductCategoryItem[]; total_count?: number }>(
      `${environment.endpointUrl}get-product-category-list`,
      payload,
    );
  }

  getCategoryDropdown(): Observable<{ code: number; status: boolean; data?: ProductCategoryItem[] }> {
    return this.http.post<{ code: number; status: boolean; data?: ProductCategoryItem[] }>(
      `${environment.endpointUrl}get-product-category-dropdown-list`,
      {},
    );
  }

  createCategory(payload: Partial<ProductCategoryItem>): Observable<{ code: number; status: boolean; message?: string }> {
    return this.http.post<{ code: number; status: boolean; message?: string }>(
      `${environment.endpointUrl}create-product-category`,
      payload,
    );
  }

  updateCategory(payload: Partial<ProductCategoryItem> & { id: number }): Observable<{ code: number; status: boolean; message?: string }> {
    return this.http.post<{ code: number; status: boolean; message?: string }>(
      `${environment.endpointUrl}update-product-category`,
      payload,
    );
  }

  deleteCategory(id: number): Observable<{ code: number; status: boolean; message?: string }> {
    return this.http.post<{ code: number; status: boolean; message?: string }>(
      `${environment.endpointUrl}delete-product-category`,
      { id },
    );
  }

  getAccountDropdown(): Observable<{ code: number; status: boolean; data?: { id: number; name: string; code?: string }[] }> {
    return this.http.get<{ code: number; status: boolean; data?: { id: number; name: string; code?: string }[] }>(
      `${environment.endpointUrl}get-client-account-account-dropdown`,
    );
  }

  getProductList(search_word = ''): Observable<{ code: number; status: boolean; data?: RetailProductItem[] }> {
    const trimmed = search_word.trim();
    const payload: { search_word?: string; page: number; limit: number } = { page: 1, limit: 100 };
    if (trimmed) {
      payload.search_word = trimmed;
    }
    return this.http.post<{ code: number; status: boolean; data?: RetailProductItem[] }>(
      `${environment.endpointUrl}get-industry-product-list`,
      payload,
    );
  }

  createProduct(payload: {
    name: string;
    sku?: string | null;
    category_id?: number | null;
    price?: number;
    available_quantity?: number;
    average_cost?: number;
  }): Observable<{ code: number; status: boolean; message?: string }> {
    return this.http.post<{ code: number; status: boolean; message?: string }>(
      `${environment.endpointUrl}create-industry-product`,
      payload,
    );
  }

  updateProduct(payload: {
    id: number;
    name?: string;
    sku?: string | null;
    category_id?: number | null;
    price?: number;
    available_quantity?: number;
    average_cost?: number;
  }): Observable<{ code: number; status: boolean; message?: string }> {
    return this.http.post<{ code: number; status: boolean; message?: string }>(
      `${environment.endpointUrl}update-industry-product`,
      payload,
    );
  }

  deleteProduct(id: number): Observable<{ code: number; status: boolean; message?: string }> {
    return this.http.post<{ code: number; status: boolean; message?: string }>(
      `${environment.endpointUrl}delete-industry-product`,
      { id },
    );
  }
}
