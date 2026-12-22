export interface TopbarStation {
  id: number;
  name: string;
  /** User/fuel-station relation ID required by change-fuel-station. */
  relationId: number;
  logoUrl?: string | null;
  /** Fuel-station image (profile attachment) rendered in the station switcher. */
  imageUrl?: string | null;
}

export interface AccessFuelStationApiItem {
  id: number;
  fuel_station?: string | null;
  industry_id?: number | null;
  fuel_station_name?: string | null;
  /** Supported for the older company-shaped API response. */
  company_name?: string | null;
  logo_url?: string | null;
  image_url?: string | null;
}

export interface AccessFuelStationListResponse {
  code: number;
  status: boolean;
  message?: string;
  selected_company?: number | null;
  selected_fuel_station?: AccessFuelStationApiItem | null;
  data?: AccessFuelStationApiItem[];
  fuel_stations?: AccessFuelStationApiItem[];
}

export interface ChangeFuelStationResponse {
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
