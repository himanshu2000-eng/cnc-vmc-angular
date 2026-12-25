import { Component, OnInit, inject } from '@angular/core';
import {
  ManufacturingService,
  MfgBom,
  MfgDashboardSummary,
  MfgJobOperationView,
  MfgJobType,
  MfgRoutingDependency,
  MfgRoutingOperation,
  MfgRoutingTemplate,
} from '../../manufacturing.service';
import { CncShopfloorService } from '../../cnc-shopfloor.service';
import { CncJob } from '../../cnc-shopfloor.model';

type HubTab = 'overview' | 'job-types' | 'routings' | 'boms' | 'create-job' | 'inspector';

export interface DagNodePos {
  code: string;
  label: string;
  status: string;
  x: number;
  y: number;
  sublabel: string;
}

export interface DagEdgePos {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
}

@Component({
  selector: 'app-manufacturing-hub',
  templateUrl: './manufacturing-hub.component.html',
  styleUrls: ['./manufacturing-hub.component.scss'],
  standalone: false,
})
export class ManufacturingHubComponent implements OnInit {
  private readonly mfgService = inject(ManufacturingService);
  private readonly cncService = inject(CncShopfloorService);

  activeTab: HubTab = 'overview';
  loading = false;
  toast = '';
  error = '';

  summary: MfgDashboardSummary | null = null;
  jobTypes: MfgJobType[] = [];
  routings: MfgRoutingTemplate[] = [];
  boms: MfgBom[] = [];
  jobs: CncJob[] = [];

  // Create Job Type form
  newJobType: Partial<MfgJobType> = {
    code: '',
    name: '',
    description: '',
    material_ownership_policy: 'company_owned',
    requires_customer_inward: false,
    requires_bom: false,
    requires_routing: true,
    requires_quality_inspection: true,
    assembly_enabled: false,
    partial_transfer_enabled: true,
    finished_goods_enabled: false,
    delivery_mode: 'finished_goods_dispatch',
    billing_mode: 'product_sale',
    is_active: true,
  };

  // Create Routing Template form
  newRouting = {
    code: '',
    name: '',
    description: '',
  };
  newRoutingOps: MfgRoutingOperation[] = [
    { operation_code: 'OP10', operation_name: 'Cutting', sequence_order: 10, planned_setup_minutes: 15, planned_cycle_minutes: 5, transfer_mode: 'partial', is_assembly: false, requires_inspection: false, qty_multiplier: 1 },
    { operation_code: 'OP20', operation_name: 'CNC Turning', sequence_order: 20, planned_setup_minutes: 30, planned_cycle_minutes: 12, transfer_mode: 'partial', is_assembly: false, requires_inspection: true, qty_multiplier: 1 },
  ];
  newRoutingDeps: MfgRoutingDependency[] = [
    { predecessor_code: 'OP10', successor_code: 'OP20', required_ratio: 1 },
  ];
  dagStatusMsg = '';

  // Create BOM form
  newBom = {
    code: '',
    name: '',
    version: 1,
    revision_notes: '',
  };
  newBomLines = [
    { component_code: 'CMP-01', component_name: 'Machined CNC Part', qty_per_unit: 2, uom: 'pcs', ownership_rule: 'company_owned' as const, scrap_allowance_pct: 2 },
  ];

  // Create Routed Job form
  newJobForm = {
    title: '',
    job_code: '',
    part_number: '',
    drawing_number: '',
    drawing_revision: 'Rev-A',
    job_type_id: null as number | null,
    routing_template_id: null as number | null,
    bom_id: null as number | null,
    target_pieces: 10,
    expected_hours: 8,
    priority: 'medium',
  };

  // Job Detail Inspector
  selectedJobId: number | null = null;
  jobDetail: Record<string, any> | null = null;
  inspectorDagNodes: DagNodePos[] = [];
  inspectorDagEdges: DagEdgePos[] = [];
  materialForm = {
    material_name: '',
    ownership: 'customer_owned',
    movement_type: 'customer_inward',
    quantity: 10,
    uom: 'pcs',
    lot_number: '',
    reference_doc: '',
  };
  inspectionForm = {
    operation_id: null as number | null,
    inspected_qty: 1,
    accepted_qty: 1,
    rejected_qty: 0,
    rework_qty: 0,
    scrap_qty: 0,
    defect_reason: '',
  };
  deliveryForm = {
    delivery_type: 'customer_return_challan',
    quantity: 1,
    billing_basis: 'service_charge',
    service_amount: 0,
    challan_number: '',
  };

  ngOnInit(): void {
    this.refreshAll();
  }

  setTab(tab: HubTab): void {
    this.activeTab = tab;
    this.error = '';
    this.toast = '';
  }

  refreshAll(): void {
    this.loading = true;
    this.mfgService.getDashboardSummary().subscribe({
      next: (r) => { this.summary = r.data; },
      error: () => { this.loading = false; },
    });
    this.mfgService.listJobTypes(true).subscribe({
      next: (r) => {
        this.jobTypes = r.data || [];
        if (!this.newJobForm.job_type_id && this.jobTypes.length) {
          this.newJobForm.job_type_id = this.jobTypes[0].id;
        }
      },
    });
    this.mfgService.listRoutings().subscribe({
      next: (r) => { this.routings = r.data || []; },
    });
    this.mfgService.listBoms().subscribe({
      next: (r) => { this.boms = r.data || []; },
    });
    this.cncService.listJobs().subscribe({
      next: (r) => {
        this.jobs = r.data || [];
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
  }

  private showOk(msg: string): void {
    this.error = '';
    this.toast = msg;
    setTimeout(() => { if (this.toast === msg) this.toast = ''; }, 4000);
  }

  private showErr(err: any): void {
    this.toast = '';
    this.error = err?.error?.detail || err?.error?.message || 'Operation failed.';
  }

  saveJobType(): void {
    if (!this.newJobType.code || !this.newJobType.name) return;
    this.mfgService.createJobType(this.newJobType).subscribe({
      next: () => {
        this.showOk('Job Type created successfully.');
        this.newJobType.code = '';
        this.newJobType.name = '';
        this.refreshAll();
      },
      error: (e) => this.showErr(e),
    });
  }

  toggleJobTypeActive(jt: MfgJobType): void {
    if (jt.is_system) return;
    this.mfgService.updateJobType(jt.id, { ...jt, is_active: !jt.is_active }).subscribe({
      next: () => { this.showOk(`Updated ${jt.name}.`); this.refreshAll(); },
      error: (e) => this.showErr(e),
    });
  }

  addRoutingOp(): void {
    const nextSeq = (this.newRoutingOps.length + 1) * 10;
    this.newRoutingOps.push({
      operation_code: `OP${nextSeq}`,
      operation_name: '',
      sequence_order: nextSeq,
      planned_setup_minutes: 15,
      planned_cycle_minutes: 10,
      transfer_mode: 'partial',
      is_assembly: false,
      requires_inspection: false,
      qty_multiplier: 1,
    });
  }

  removeRoutingOp(idx: number): void {
    this.newRoutingOps.splice(idx, 1);
  }

  addRoutingDep(): void {
    this.newRoutingDeps.push({ predecessor_code: '', successor_code: '', required_ratio: 1 });
  }

  removeRoutingDep(idx: number): void {
    this.newRoutingDeps.splice(idx, 1);
  }

  validateNewDag(): void {
    const codes = this.newRoutingOps.map((o) => o.operation_code.trim().toUpperCase()).filter(Boolean);
    const deps = this.newRoutingDeps
      .filter((d) => d.predecessor_code && d.successor_code)
      .map((d) => ({
        predecessor_code: d.predecessor_code.trim().toUpperCase(),
        successor_code: d.successor_code.trim().toUpperCase(),
        required_ratio: Number(d.required_ratio) || 1,
      }));
    this.mfgService.validateDag(codes, deps).subscribe({
      next: (res) => {
        this.dagStatusMsg = res.valid
          ? `Valid DAG! Order: ${res.topological_order.join(' → ')}`
          : `Invalid DAG: ${res.error}`;
      },
      error: (e) => this.showErr(e),
    });
  }

  saveRouting(): void {
    if (!this.newRouting.code || !this.newRouting.name) return;
    this.mfgService.createRouting({
      ...this.newRouting,
      operations: this.newRoutingOps,
      dependencies: this.newRoutingDeps.filter((d) => d.predecessor_code && d.successor_code),
    }).subscribe({
      next: () => {
        this.showOk('Routing template saved.');
        this.newRouting = { code: '', name: '', description: '' };
        this.dagStatusMsg = '';
        this.refreshAll();
      },
      error: (e) => this.showErr(e),
    });
  }

  addBomLine(): void {
    this.newBomLines.push({ component_code: '', component_name: '', qty_per_unit: 1, uom: 'pcs', ownership_rule: 'company_owned', scrap_allowance_pct: 0 });
  }

  removeBomLine(idx: number): void {
    this.newBomLines.splice(idx, 1);
  }

  saveBom(): void {
    if (!this.newBom.code || !this.newBom.name) return;
    this.mfgService.createBom({
      ...this.newBom,
      lines: this.newBomLines.filter((l) => l.component_name.trim()),
    }).subscribe({
      next: () => {
        this.showOk('BOM saved successfully.');
        this.newBom = { code: '', name: '', version: 1, revision_notes: '' };
        this.refreshAll();
      },
      error: (e) => this.showErr(e),
    });
  }

  createRoutedJob(): void {
    if (!this.newJobForm.title || !this.newJobForm.job_type_id) return;
    this.mfgService.createMfgJob({
      ...this.newJobForm,
      job_code: this.newJobForm.job_code || undefined,
      routing_template_id: this.newJobForm.routing_template_id || undefined,
      bom_id: this.newJobForm.bom_id || undefined,
    }).subscribe({
      next: (r) => {
        this.showOk(`Created job ${r.data.job_code}`);
        this.selectedJobId = r.data.id;
        this.refreshAll();
        this.loadJobDetail(r.data.id);
        this.activeTab = 'inspector';
      },
      error: (e) => this.showErr(e),
    });
  }

  loadJobDetail(jobId: number | null): void {
    if (!jobId) return;
    this.selectedJobId = Number(jobId);
    this.mfgService.getMfgJobDetail(this.selectedJobId).subscribe({
      next: (r) => {
        this.jobDetail = r.data;
        this.buildInspectorDag();
      },
      error: (e) => this.showErr(e),
    });
  }

  private buildInspectorDag(): void {
    const ops: MfgJobOperationView[] = this.jobDetail?.['operations'] || [];
    const deps: { predecessor_code: string; successor_code: string; required_ratio: number; transferred_qty: number }[] =
      this.jobDetail?.['dependencies'] || [];

    const colW = 210;
    const rowH = 96;
    const posMap = new Map<string, DagNodePos>();

    this.inspectorDagNodes = ops.map((op, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const node: DagNodePos = {
        code: op.operation_code,
        label: op.operation_name,
        status: op.computed_status || op.status || 'pending',
        x: 24 + col * colW,
        y: 20 + row * rowH,
        sublabel: `${op.accepted_qty}/${op.planned_qty} ok · WIP ${op.wip_qty}`,
      };
      posMap.set(node.code, node);
      return node;
    });

    this.inspectorDagEdges = deps
      .filter((d) => posMap.has(d.predecessor_code) && posMap.has(d.successor_code))
      .map((d) => {
        const a = posMap.get(d.predecessor_code)!;
        const b = posMap.get(d.successor_code)!;
        return {
          x1: a.x + 168,
          y1: a.y + 30,
          x2: b.x,
          y2: b.y + 30,
          label: `${d.transferred_qty} (x${d.required_ratio})`,
        };
      });
  }

  nodeFill(status: string): string {
    switch ((status || '').toLowerCase()) {
      case 'completed': return '#ecfdf5';
      case 'running': return '#eff6ff';
      case 'ready': return '#fff7ed';
      case 'blocked': return '#fef2f2';
      case 'on_hold': return '#f3f4f6';
      default: return '#f8fafc';
    }
  }

  nodeStroke(status: string): string {
    switch ((status || '').toLowerCase()) {
      case 'completed': return '#10b981';
      case 'running': return '#063bea';
      case 'ready': return '#ff8000';
      case 'blocked': return '#ef4444';
      case 'on_hold': return '#64748b';
      default: return '#cbd5e1';
    }
  }

  transitionSelectedJob(target: string): void {
    if (!this.selectedJobId) return;
    this.mfgService.transitionJob(this.selectedJobId, target).subscribe({
      next: () => { this.showOk(`Job moved to ${target}.`); this.loadJobDetail(this.selectedJobId); },
      error: (e) => this.showErr(e),
    });
  }

  submitMaterial(): void {
    if (!this.selectedJobId || !this.materialForm.material_name) return;
    this.mfgService.recordMaterial(this.selectedJobId, this.materialForm).subscribe({
      next: () => { this.showOk('Material movement recorded.'); this.loadJobDetail(this.selectedJobId); },
      error: (e) => this.showErr(e),
    });
  }

  submitInspection(): void {
    if (!this.selectedJobId) return;
    this.mfgService.recordInspection(this.selectedJobId, this.inspectionForm).subscribe({
      next: () => { this.showOk('Quality inspection recorded.'); this.loadJobDetail(this.selectedJobId); },
      error: (e) => this.showErr(e),
    });
  }

  submitDelivery(): void {
    if (!this.selectedJobId) return;
    this.mfgService.createDelivery(this.selectedJobId, this.deliveryForm).subscribe({
      next: () => { this.showOk('Delivery / Return Challan recorded.'); this.loadJobDetail(this.selectedJobId); },
      error: (e) => this.showErr(e),
    });
  }
}
