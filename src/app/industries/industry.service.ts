import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

export type IndustryType = 'manufacturing' | 'service' | 'hybrid';

export interface IndustryFields {
  name: string;
  industry_type: IndustryType;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  gst_number?: string | null;
  vat_number?: string | null;
  cin_number?: string | null;
  street?: string | null;
  city_id?: number | null;
  state_id?: number | null;
  country_id?: number | null;
  pincode?: string | null;
  is_active?: boolean;
}

export interface IndustryRecord extends IndustryFields {
  id: number;
  city_name: string | null;
  state_name: string | null;
  country_name: string | null;
  profile_url: string | null;
}

interface Result {
  status: boolean;
  code: number;
  message?: string;
}

interface IndustryList extends Result {
  data: IndustryRecord[];
  total_records: number;
  total_pages: number;
}

export interface IndustryFilter {
  page: number;
  limit: number;
  column?: 'name' | 'industry_type' | 'email' | 'city' | 'state';
  search_word?: string;
  industry_type?: IndustryType;
  user_id?: number;
}

@Injectable({ providedIn: 'root' })
export class IndustryService {
  private readonly http = inject(HttpClient);

  list(token: string, filter: IndustryFilter) {
    return this.request<IndustryList>(token, 'get-industry-list', filter);
  }

  get(token: string, id: number) {
    return this.request<Result & { data: IndustryRecord }>(token, `get-industry-form/${id}`);
  }

  create(token: string, values: IndustryFields & { user_id?: number }) {
    return this.request<Result & { id: number }>(token, 'create-industry', values);
  }

  update(token: string, id: number, values: Partial<IndustryFields>) {
    return this.request<Result>(token, 'update-industry', { ...values, res_id: id });
  }

  remove(token: string, id: number) {
    return this.request<Result>(token, `delete-industry/${id}`);
  }

  private request<T extends Result>(token: string, path: string, body?: object): Observable<T> {
    return this.http.request<T | [Result, number]>(body ? 'POST' : 'GET', `/api/${path}`, {
      headers: { 'auth-token': token },
      body,
    }).pipe(map(result => {
      if (Array.isArray(result)) throw new Error(result[0]?.message || 'Sign in again.');
      if (!result.status || result.code !== 0 || result.message === 'Access Denied.') {
        throw new Error(result.message || 'Industry request failed.');
      }
      return result;
    }));
  }
}
