export interface CreateIndustryMachinePointNozzlePayload {
  name: string;
  start_reading?: number;
  end_reading?: number;
  is_active?: boolean;
}

export interface CreateIndustryMachinePointPayload {
  name: string;
  company_machine_id?: number | null;
  is_active?: boolean;
  nozzles?: CreateIndustryMachinePointNozzlePayload[];
}

export interface CreateIndustryMachinePointResponse {
  code: number;
  status: boolean;
  id?: number;
  data?: { id?: number };
  message?: string;
}

export interface IndustryMachinePointFormNozzle {
  id: number;
  name: string;
  start_reading: number;
  end_reading: number;
  total_dispensed?: number;
  is_active?: boolean;
}

export interface IndustryMachinePointForm {
  id: number;
  name: string;
  company_machine_id: number | null;
  is_active?: boolean;
  nozzles: IndustryMachinePointFormNozzle[];
}

export interface GetIndustryMachinePointFormResponse {
  code: number;
  status: boolean;
  data?: IndustryMachinePointForm;
  message?: string;
}

export interface UpdateIndustryMachinePointNozzlePayload {
  id?: number | null;
  name: string;
  start_reading: number;
  end_reading: number;
  is_active?: boolean;
}

export interface UpdateIndustryMachinePointPayload {
  id: number;
  name?: string;
  company_machine_id?: number;
  is_active?: boolean;
  nozzles?: UpdateIndustryMachinePointNozzlePayload[];
}

export interface UpdateIndustryMachinePointResponse {
  code: number;
  status: boolean;
  message?: string;
}
