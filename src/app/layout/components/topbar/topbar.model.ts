export interface TopbarStation {
  id: number;
  name: string;
  /** User/industry relation ID required by change-industry. */
  relationId: number;
  logoUrl?: string | null;
  /** Fuel-station image (profile attachment) rendered in the station switcher. */
  imageUrl?: string | null;
}

export interface AccessIndustryApiItem {
  id: number;
  industry?: string | null;
  industry_id?: number | null;
  industry_name?: string | null;
  /** Supported for the older company-shaped API response. */
  company_name?: string | null;
  logo_url?: string | null;
  image_url?: string | null;
}

export interface AccessIndustryListResponse {
  code: number;
  status: boolean;
  message?: string;
  selected_company?: number | null;
  selected_industry?: AccessIndustryApiItem | null;
  data?: AccessIndustryApiItem[];
  industries?: AccessIndustryApiItem[];
}

export interface ChangeIndustryResponse {
  code: number;
  status: boolean;
  message?: string | null;
}

export interface ComputeStandardDensityRequest {
  temperature: number;
  density: number;
}

export interface ComputeStandardDensityResponse {
  code: number;
  status: boolean;
  message?: string;
  standard_density?: number;
}

export type ChangePasswordStep = 'confirm' | 'sent';

export interface TopbarBranch {
  id: number;
  industry_id: number;
  name: string;
  code?: string | null;
  is_default?: boolean;
}

export interface AccessBranchListResponse {
  code: number;
  status: boolean;
  message?: string;
  branches?: TopbarBranch[];
  selected_branch_id?: number | null;
  selected_branch?: TopbarBranch | null;
}

export interface SwitchBranchResponse {
  code: number;
  status: boolean;
  message?: string | null;
  selected_branch?: TopbarBranch | null;
}
