import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import {
  ApiResponse,
  CncDashboardData,
  CncJob,
  CncJobBreak,
  CncJobDetail,
  CncMachine,
  CncMe,
  CncOperator,
  CncWorkSession,
  CncWsEvent,
  JobPriority,
  JobStatus,
  LiveConnectionState,
  MachineType,
  MyEffectivePermissions,
} from './cnc-shopfloor.model';

@Injectable({ providedIn: 'root' })
export class CncShopfloorService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly baseUrl = `${environment.endpointUrl}cnc`;

  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private shouldReconnect = false;
  private refCount = 0;

  private readonly eventsSubject = new Subject<CncWsEvent>();
  readonly events$ = this.eventsSubject.asObservable();
  readonly connectionState = signal<LiveConnectionState>('polling');

  getMe(): Observable<ApiResponse<CncMe>> {
    return this.http.get<ApiResponse<CncMe>>(`${this.baseUrl}/me`);
  }

  getMyPermissions(): Observable<ApiResponse<MyEffectivePermissions>> {
    return this.http.get<ApiResponse<MyEffectivePermissions>>(`${environment.endpointUrl}rbac/my-permissions`);
  }

  getOperators(): Observable<ApiResponse<CncOperator[]>> {
    return this.http.get<ApiResponse<CncOperator[]>>(`${this.baseUrl}/operators`);
  }

  getDashboard(machineType?: MachineType | ''): Observable<ApiResponse<CncDashboardData>> {
    let params = new HttpParams();
    if (machineType) {
      params = params.set('machine_type', machineType);
    }
    return this.http.get<ApiResponse<CncDashboardData>>(`${this.baseUrl}/dashboard`, { params });
  }

  listMachines(filters?: { machineType?: MachineType | ''; search?: string; includeInactive?: boolean }): Observable<ApiResponse<CncMachine[]>> {
    let params = new HttpParams();
    if (filters?.machineType) params = params.set('machine_type', filters.machineType);
    if (filters?.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters?.includeInactive !== undefined) params = params.set('include_inactive', String(filters.includeInactive));
    return this.http.get<ApiResponse<CncMachine[]>>(`${this.baseUrl}/machines`, { params });
  }

  createMachine(payload: {
    name: string;
    code: string;
    machine_type: MachineType;
    manufacturer?: string | null;
    model_number?: string | null;
    notes?: string | null;
    is_active: boolean;
    assigned_user_ids: number[];
  }): Observable<ApiResponse<{ id: number }>> {
    return this.http.post<ApiResponse<{ id: number }>>(`${this.baseUrl}/machines`, payload);
  }

  updateMachine(machineId: number, payload: {
    name?: string;
    code?: string;
    machine_type?: MachineType;
    manufacturer?: string | null;
    model_number?: string | null;
    notes?: string | null;
    is_active?: boolean;
    assigned_user_ids?: number[];
  }): Observable<ApiResponse<unknown>> {
    return this.http.put<ApiResponse<unknown>>(`${this.baseUrl}/machines/${machineId}`, payload);
  }

  assignMachineUsers(machineId: number, userIds: number[]): Observable<ApiResponse<unknown>> {
    return this.http.put<ApiResponse<unknown>>(`${this.baseUrl}/machines/${machineId}/users`, { user_ids: userIds });
  }

  deleteMachine(machineId: number): Observable<ApiResponse<unknown>> {
    return this.http.delete<ApiResponse<unknown>>(`${this.baseUrl}/machines/${machineId}`);
  }

  listJobs(filters?: { status?: JobStatus | ''; priority?: JobPriority | ''; search?: string; assignedToMe?: boolean }): Observable<ApiResponse<CncJob[]>> {
    let params = new HttpParams();
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.priority) params = params.set('priority', filters.priority);
    if (filters?.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters?.assignedToMe) params = params.set('assigned_to_me', 'true');
    return this.http.get<ApiResponse<CncJob[]>>(`${this.baseUrl}/jobs`, { params });
  }

  getJobDetail(jobId: number): Observable<ApiResponse<CncJobDetail>> {
    return this.http.get<ApiResponse<CncJobDetail>>(`${this.baseUrl}/jobs/${jobId}`);
  }

  createJob(payload: {
    title: string;
    job_code?: string | null;
    part_number?: string | null;
    description?: string | null;
    default_machine_id?: number | null;
    target_pieces: number;
    expected_hours: number;
    priority: JobPriority;
    due_date?: string | null;
    assigned_user_ids: number[];
  }): Observable<ApiResponse<{ id: number; job_code: string }>> {
    return this.http.post<ApiResponse<{ id: number; job_code: string }>>(`${this.baseUrl}/jobs`, payload);
  }

  updateJob(jobId: number, payload: {
    title?: string;
    job_code?: string | null;
    part_number?: string | null;
    description?: string | null;
    default_machine_id?: number | null;
    target_pieces?: number;
    expected_hours?: number;
    priority?: JobPriority;
    status?: JobStatus;
    due_date?: string | null;
    assigned_user_ids?: number[];
  }): Observable<ApiResponse<unknown>> {
    return this.http.put<ApiResponse<unknown>>(`${this.baseUrl}/jobs/${jobId}`, payload);
  }

  deleteJob(jobId: number): Observable<ApiResponse<unknown>> {
    return this.http.delete<ApiResponse<unknown>>(`${this.baseUrl}/jobs/${jobId}`);
  }

  listSessions(filters?: { status?: 'running' | 'stopped' | ''; machineId?: number | null; limit?: number }): Observable<ApiResponse<CncWorkSession[]>> {
    let params = new HttpParams();
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.machineId) params = params.set('machine_id', String(filters.machineId));
    params = params.set('limit', String(filters?.limit ?? 100));
    return this.http.get<ApiResponse<CncWorkSession[]>>(`${this.baseUrl}/sessions`, { params });
  }

  listBreaks(filters?: { status?: 'active' | 'ended' | ''; machineId?: number | null; reason?: string; limit?: number }): Observable<ApiResponse<CncJobBreak[]>> {
    let params = new HttpParams();
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.machineId) params = params.set('machine_id', String(filters.machineId));
    if (filters?.reason?.trim()) params = params.set('reason', filters.reason.trim());
    params = params.set('limit', String(filters?.limit ?? 100));
    return this.http.get<ApiResponse<CncJobBreak[]>>(`${this.baseUrl}/breaks`, { params });
  }

  startSession(payload: { job_id: number; machine_id: number; notes?: string | null; source?: 'web' | 'mobile' }): Observable<ApiResponse<CncWorkSession>> {
    return this.http.post<ApiResponse<CncWorkSession>>(`${this.baseUrl}/sessions/start`, {
      ...payload,
      source: payload.source ?? 'web',
    });
  }

  stopSession(payload: {
    session_id?: number;
    pieces_completed: number;
    mark_job_completed?: boolean;
    stop_reason?: string | null;
    notes?: string | null;
  }): Observable<ApiResponse<CncWorkSession>> {
    return this.http.post<ApiResponse<CncWorkSession>>(`${this.baseUrl}/sessions/stop`, payload);
  }

  retainLiveSocket(): void {
    this.refCount += 1;
    this.shouldReconnect = true;
    if (!this.socket || this.socket.readyState === WebSocket.CLOSED) {
      this.openSocket();
    }
  }

  releaseLiveSocket(): void {
    this.refCount = Math.max(0, this.refCount - 1);
    if (this.refCount === 0) {
      this.shouldReconnect = false;
      this.clearTimers();
      this.socket?.close();
      this.socket = null;
      this.connectionState.set('polling');
    }
  }

  private openSocket(): void {
    const token = this.authService.getAuthToken();
    if (!token || typeof window === 'undefined') {
      this.connectionState.set('polling');
      return;
    }
    this.clearTimers();
    this.connectionState.set('connecting');
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}${this.baseUrl}/ws`;
    const ws = new WebSocket(wsUrl);
    this.socket = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth', token }));
      this.pingTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send('ping');
        }
      }, 25000);
    };

    ws.onmessage = (event: MessageEvent<string>) => {
      if (event.data === 'pong') return;
      try {
        const parsed = JSON.parse(event.data) as CncWsEvent;
        if (parsed.type === 'connected') {
          this.connectionState.set('connected');
        }
        this.eventsSubject.next(parsed);
      } catch {
        // Ignore malformed messages.
      }
    };

    ws.onerror = () => {
      this.connectionState.set('polling');
    };

    ws.onclose = () => {
      this.clearTimers();
      this.socket = null;
      this.connectionState.set('polling');
      if (this.shouldReconnect) {
        this.reconnectTimer = setTimeout(() => this.openSocket(), 4000);
      }
    };
  }

  private clearTimers(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  formatDuration(totalSeconds: number): string {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }

  computeLiveElapsed(session: CncWorkSession, nowMs: number): number {
    if (session.status !== 'running' && session.duration_seconds !== null) {
      return session.duration_seconds;
    }
    const startMs = Date.parse(session.started_at);
    if (!Number.isFinite(startMs)) {
      return session.elapsed_seconds;
    }
    return Math.max(0, Math.floor((nowMs - startMs) / 1000));
  }

  computeLiveBreakElapsed(item: CncJobBreak, nowMs: number): number {
    if (item.status !== 'active' && item.duration_seconds !== null) {
      return item.duration_seconds;
    }
    const startMs = Date.parse(item.started_at);
    if (!Number.isFinite(startMs)) {
      return item.elapsed_seconds;
    }
    return Math.max(0, Math.floor((nowMs - startMs) / 1000));
  }

  getInitials(name: string): string {
    const clean = (name || '').replace(/^DEMO\s*·\s*/i, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'OP';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
}

