import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from './cnc-shopfloor.model';

export interface MfgJobType {
  id: number;
  industry_id: number | null;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  is_system: boolean;
  material_ownership_policy: 'customer_owned' | 'company_owned' | 'mixed';
  requires_customer_inward: boolean;
  requires_bom: boolean;
  requires_routing: boolean;
  requires_quality_inspection: boolean;
  assembly_enabled: boolean;
  partial_transfer_enabled: boolean;
  finished_goods_enabled: boolean;
  delivery_mode: string;
  billing_mode: string;
  default_routing_template_id: number | null;
  version: number;
}

export interface MfgRoutingOperation {
  operation_code: string;
  operation_name: string;
  sequence_order: number;
  work_center?: string | null;
  default_machine_id?: number | null;
  planned_setup_minutes: number;
  planned_cycle_minutes: number;
  transfer_mode: 'partial' | 'batch';
  is_assembly: boolean;
  requires_inspection: boolean;
  qty_multiplier: number;
  instructions?: string | null;
  drawing_reference?: string | null;
}

export interface MfgRoutingDependency {
  predecessor_code: string;
  successor_code: string;
  required_ratio: number;
}

export interface MfgRoutingTemplate {
  id: number;
  code: string;
  name: string;
  description: string | null;
  current_version: number;
  is_active: boolean;
  operations: MfgRoutingOperation[];
  dependencies: MfgRoutingDependency[];
}

export interface MfgBomLine {
  component_product_id?: number | null;
  component_code?: string | null;
  component_name: string;
  qty_per_unit: number;
  uom: string;
  ownership_rule: 'customer_owned' | 'company_owned' | 'mixed';
  scrap_allowance_pct: number;
  notes?: string | null;
}

export interface MfgBom {
  id: number;
  code: string;
  name: string;
  product_id: number | null;
  version: number;
  revision_notes: string | null;
  is_active: boolean;
  lines: MfgBomLine[];
}

export interface MfgJobOperationView {
  id: number;
  job_id: number;
  operation_code: string;
  operation_name: string;
  sequence_order: number;
  work_center: string | null;
  machine_id: number | null;
  machine_name: string | null;
  machine_code: string | null;
  transfer_mode: 'partial' | 'batch';
  is_assembly: boolean;
  requires_inspection: boolean;
  planned_qty: number;
  received_qty: number;
  processed_qty: number;
  accepted_qty: number;
  rejected_qty: number;
  rework_qty: number;
  scrap_qty: number;
  transferred_qty: number;
  wip_qty: number;
  available_qty: number;
  status: string;
  computed_status: string;
  is_ready: boolean;
  blocking_reason: string | null;
  instructions: string | null;
  assigned_operators: { user_id: number; name: string; email: string }[];
}

export interface MfgDashboardSummary {
  total_operations: number;
  running_operations: number;
  ready_operations: number;
  on_hold_operations: number;
  completed_operations: number;
  pending_inspections: number;
  total_wip_qty: number;
  customer_material_outstanding: number;
  jobs_by_type: { job_type_code: string; count: number }[];
}

@Injectable({ providedIn: 'root' })
export class ManufacturingService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.endpointUrl}manufacturing`;

  getDashboardSummary(): Observable<ApiResponse<MfgDashboardSummary>> {
    return this.http.get<ApiResponse<MfgDashboardSummary>>(`${this.baseUrl}/dashboard/summary`);
  }

  listJobTypes(includeInactive = true): Observable<ApiResponse<MfgJobType[]>> {
    return this.http.get<ApiResponse<MfgJobType[]>>(`${this.baseUrl}/job-types?include_inactive=${includeInactive}`);
  }

  createJobType(payload: Partial<MfgJobType>): Observable<ApiResponse<MfgJobType>> {
    return this.http.post<ApiResponse<MfgJobType>>(`${this.baseUrl}/job-types`, payload);
  }

  updateJobType(id: number, payload: Partial<MfgJobType>): Observable<ApiResponse<MfgJobType>> {
    return this.http.put<ApiResponse<MfgJobType>>(`${this.baseUrl}/job-types/${id}`, payload);
  }

  listRoutings(): Observable<ApiResponse<MfgRoutingTemplate[]>> {
    return this.http.get<ApiResponse<MfgRoutingTemplate[]>>(`${this.baseUrl}/routings`);
  }

  validateDag(operationCodes: string[], dependencies: MfgRoutingDependency[]): Observable<{ status: boolean; valid: boolean; topological_order: string[]; error?: string }> {
    return this.http.post<{ status: boolean; valid: boolean; topological_order: string[]; error?: string }>(
      `${this.baseUrl}/routings/validate-dag`,
      { operation_codes: operationCodes, dependencies }
    );
  }

  createRouting(payload: {
    code: string;
    name: string;
    description?: string;
    operations: MfgRoutingOperation[];
    dependencies: MfgRoutingDependency[];
  }): Observable<ApiResponse<{ id: number; code: string; version: number }>> {
    return this.http.post<ApiResponse<{ id: number; code: string; version: number }>>(`${this.baseUrl}/routings`, payload);
  }

  listBoms(): Observable<ApiResponse<MfgBom[]>> {
    return this.http.get<ApiResponse<MfgBom[]>>(`${this.baseUrl}/boms`);
  }

  createBom(payload: {
    code: string;
    name: string;
    version: number;
    revision_notes?: string;
    lines: MfgBomLine[];
  }): Observable<ApiResponse<{ id: number; code: string; version: number }>> {
    return this.http.post<ApiResponse<{ id: number; code: string; version: number }>>(`${this.baseUrl}/boms`, payload);
  }

  createMfgJob(payload: Record<string, unknown>): Observable<ApiResponse<{ id: number; job_code: string; lifecycle_status: string }>> {
    return this.http.post<ApiResponse<{ id: number; job_code: string; lifecycle_status: string }>>(`${this.baseUrl}/jobs`, payload);
  }

  getMfgJobDetail(jobId: number): Observable<ApiResponse<Record<string, any>>> {
    return this.http.get<ApiResponse<Record<string, any>>>(`${this.baseUrl}/jobs/${jobId}`);
  }

  transitionJob(jobId: number, lifecycle_status: string, notes?: string): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/jobs/${jobId}/transition`, { lifecycle_status, notes });
  }

  recordMaterial(jobId: number, payload: Record<string, unknown>): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/jobs/${jobId}/materials`, payload);
  }

  recordInspection(jobId: number, payload: Record<string, unknown>): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/jobs/${jobId}/inspections`, payload);
  }

  createDelivery(jobId: number, payload: Record<string, unknown>): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/jobs/${jobId}/deliveries`, payload);
  }

  transferOperationQty(fromOpId: number, toOpId: number, quantity: number, notes?: string): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/operations/${fromOpId}/transfer`, {
      to_operation_id: toOpId,
      quantity,
      notes,
    });
  }
}
