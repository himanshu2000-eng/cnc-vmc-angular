import { Injectable, signal } from '@angular/core';
export type Row = Record<string, any>;
export interface ApiResult extends Row { data?: any; status?: boolean; message?: string; }
@Injectable({providedIn:'root'})
export class AdminApi {
  readonly token = signal(sessionStorage.getItem('nexora.session') || '');
  readonly rights = signal<Row>({});
  store(token: string) {
    sessionStorage.setItem('nexora.session', token);
    this.token.set(token);
  }
  logout() {
    sessionStorage.removeItem('nexora.session');
    this.token.set('');
    this.rights.set({});
  }
  async call(path: string, body?: Row, signal?: AbortSignal): Promise<ApiResult> {
    const headers: Record<string,string> = {};
    if (this.token() && !path.startsWith('browser-auth/')) headers['auth-token'] = this.token();
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch('/api/' + path, {method: body ? 'POST' : 'GET', headers,
      body: body ? JSON.stringify(body) : undefined, cache:'no-store', signal});
    const result = await response.json().catch(() => ({}));
    if ((response.status === 401 || (Array.isArray(result) && result[1] === 401)) && !path.startsWith('browser-auth/')) {
      this.logout();
      throw new Error('Session expired. Please sign in.');
    }
    if (!response.ok || Array.isArray(result) || result.status === false || result.code === 1 || result.message === 'Access Denied.') {
      throw new Error(typeof result.detail === 'string' ? result.detail : result.message || 'Request failed. Check the fields and try again.');
    }
    return result;
  }
  async loadRights() {
    const r = await this.call('get-access-rights');
    this.rights.set(r.data || r);
  }
}
