export type MachineType = 'CNC' | 'VMC';
export type JobPriority = 'low' | 'medium' | 'high' | 'urgent';
export type JobStatus = 'pending' | 'in_progress' | 'paused' | 'completed' | 'cancelled';
export type LiveConnectionState = 'connected' | 'connecting' | 'polling';

export interface CncAssignedUser {
  id: number;
  name: string;
  email: string;
  role_name: string;
}

export interface CncOperator extends CncAssignedUser {
  mobile_number: string | null;
  assigned_machines: number;
  active_jobs: number;
  is_working: boolean;
}

export interface CncWorkSession {
  id: number;
  industry_id: number;
  branch_id: number | null;
  job_id: number;
  job_code: string;
  job_title: string;
  part_number: string | null;
  target_pieces: number;
  job_completed_pieces: number;
  expected_hours: number;
  machine_id: number;
  machine_code: string;
  machine_name: string;
  machine_type: MachineType;
  user_id: number;
  user_name: string;
  user_email: string;
  status: 'running' | 'stopped';
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  elapsed_seconds: number;
  pieces_completed: number;
  stop_reason: string | null;
  notes: string | null;
  source: 'mobile' | 'web';
}

export const DEFAULT_BREAK_REASONS: string[] = [
  'Tea Break',
  'Lunch Break',
  'Shift End',
  'Tool Change',
  'Machine Maintenance',
  'Power Cut',
  'Material Wait',
  'Job Completed',
  'Other',
];

export interface CncJobBreak {
  id: number;
  industry_id: number;
  branch_id: number | null;
  job_id: number;
  job_code: string;
  job_title: string;
  machine_id: number;
  machine_code: string;
  machine_name: string;
  machine_type: MachineType;
  user_id: number;
  user_name: string;
  user_email: string;
  stopped_session_id: number | null;
  resumed_session_id: number | null;
  reason: string;
  notes: string | null;
  status: 'active' | 'ended';
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  elapsed_seconds: number;
}

export interface CncJobHistoryItem {
  job_id: number;
  job_code: string;
  title: string;
  part_number: string | null;
  status: JobStatus;
  priority: JobPriority;
  target_pieces: number;
  completed_pieces: number;
  expected_hours: number;
  actual_hours: number;
  break_count: number;
  total_break_seconds: number;
  operators_worked: string[];
  machines_used: string[];
  estimated_end_time: string | null;
}

export interface CncMe {
  user_id: number;
  user_name: string;
  email: string;
  user_type: 'admin' | 'client';
  role_name: string;
  industry_id: number;
  industry_name: string;
  branch_id: number | null;
  allowed_branch_ids?: number[] | null;
  is_admin: boolean;
  is_manager: boolean;
  effective_permissions?: string[];
  assigned_machine_count: number;
  pending_job_count: number;
  active_session: CncWorkSession | null;
  break_reasons?: string[];
}

export interface MyEffectivePermissions {
  user_id: number;
  user_name: string;
  user_type: 'admin' | 'client';
  role_id: number | null;
  role_name: string;
  industry_id: number;
  industry_name: string;
  branch_id: number | null;
  allowed_branch_ids: number[] | null;
  is_admin: boolean;
  effective_permissions: string[];
}

export interface CncMachine {
  id: number;
  industry_id?: number;
  branch_id: number | null;
  branch_name: string | null;
  name: string;
  code: string;
  machine_type: MachineType;
  manufacturer: string | null;
  model_number: string | null;
  notes?: string | null;
  is_active: boolean;
  live_status: 'running' | 'idle' | 'inactive';
  assigned_users: CncAssignedUser[];
  active_sessions: CncWorkSession[];
  created_at?: string | null;
}

export interface CncJob {
  id: number;
  industry_id: number;
  branch_id: number | null;
  job_code: string;
  title: string;
  part_number: string | null;
  description: string | null;
  default_machine_id: number | null;
  default_machine_code: string | null;
  default_machine_name: string | null;
  default_machine_type: MachineType | null;
  target_pieces: number;
  completed_pieces: number;
  progress_percent: number;
  expected_hours: number;
  actual_hours: number;
  is_over_budget: boolean;
  priority: JobPriority;
  status: JobStatus;
  due_date: string | null;
  running_count: number;
  break_count: number;
  active_break_count: number;
  total_break_seconds: number;
  operators_worked: string[];
  machines_used: string[];
  estimated_end_time: string | null;
  assigned_users: CncAssignedUser[];
  active_sessions: CncWorkSession[];
  created_at: string | null;
}

export interface CncJobDetail extends Omit<CncJob, 'running_count' | 'active_sessions'> {
  sessions: CncWorkSession[];
  breaks: CncJobBreak[];
}

export interface CncOverBudgetAlert {
  job_id: number;
  job_code: string;
  title: string;
  expected_hours: number;
  actual_hours: number;
  target_pieces: number;
  completed_pieces: number;
  status: JobStatus;
}

export interface CncDashboardKpis {
  total_machines: number;
  running_machines: number;
  idle_machines: number;
  active_operators: number;
  total_jobs: number;
  pending_jobs: number;
  in_progress_jobs: number;
  paused_jobs: number;
  completed_jobs: number;
  target_pieces: number;
  completed_pieces: number;
  expected_hours: number;
  actual_hours: number;
  over_budget_jobs: number;
  total_breaks: number;
  active_breaks: number;
  total_break_minutes: number;
}

export interface CncDashboardData {
  industry_id: number;
  industry_name: string;
  server_time: string;
  break_reasons: string[];
  kpis: CncDashboardKpis;
  machines: CncMachine[];
  active_sessions: CncWorkSession[];
  recent_sessions: CncWorkSession[];
  active_breaks: CncJobBreak[];
  recent_breaks: CncJobBreak[];
  job_history: CncJobHistoryItem[];
  over_budget_alerts: CncOverBudgetAlert[];
}

export interface ApiResponse<T> {
  status: boolean;
  message?: string;
  data: T;
}

export interface CncWsEvent {
  type: 'connected' | 'session_started' | 'session_stopped' | 'job_updated' | 'machine_updated';
  industry_id?: number;
  timestamp?: string;
  data?: Record<string, unknown>;
}

