import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '../../core/services/toast.service';
import { TopbarService } from '../../layout/components/topbar/topbar.service';
import { ClientBranchItem, ClientBranchesService } from './client-branches.service';

@Component({
  selector: 'app-client-branches',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="main-section">
      <header class="header">
        <div class="d-flex align-items-center">
          <span class="page-header-icon" aria-hidden="true">
            <app-icon name="building-2" [size]="20"></app-icon>
          </span>
          <h2 class="font-display ms-2">Branches</h2>
        </div>
        <div class="text-muted" style="font-size:13px;">Manage your industry branches (new branches are created from Admin Panel)</div>
      </header>

      <div class="mt-3">
        @if (isLoading() && branches().length === 0) {
        <app-loader [centered]="true"></app-loader>
        } @else {
        <div class="table-wrap">
          <table class="w-100" aria-label="Client Branches Table">
            <thead>
              <tr>
                <th scope="col" style="width:60px;">#</th>
                <th scope="col">Branch Name</th>
                <th scope="col">Code</th>
                <th scope="col">Phone</th>
                <th scope="col">Address</th>
                <th scope="col">City</th>
                <th scope="col">State</th>
                <th scope="col">Default</th>
                <th scope="col" class="list-actions-head" style="width:100px;">Action</th>
              </tr>
            </thead>
            <tbody>
              @if (branches().length === 0) {
              <tr>
                <td colspan="9" class="empty-text">No Branches Found.</td>
              </tr>
              } @else {
              @for (branch of branches(); track branch.id; let i = $index) {
              <tr class="list-table-row list-fade" [style.animation-delay.ms]="i * 30">
                <td class="list-number-cell">{{ i + 1 }}</td>
                <td class="list-primary-cell">{{ branch.name }}</td>
                <td>{{ branch.code || '-' }}</td>
                <td>{{ branch.phone || '-' }}</td>
                <td>{{ branch.street || '-' }}</td>
                <td>{{ branch.city_name || '-' }}</td>
                <td>{{ branch.state_name || '-' }}</td>
                <td>
                  @if (branch.is_default) {
                  <span style="display:inline-flex; align-items:center; padding:2px 10px; border-radius:999px; font-size:12px; font-weight:600; background:#e0f2fe; color:#063bea;">Default</span>
                  } @else {
                  <span>-</span>
                  }
                </td>
                <td class="list-actions-cell">
                  <div class="list-actions-wrapper">
                    <button type="button" class="list-edit-btn" (click)="openEdit(branch)" aria-label="Manage branch">
                      <app-icon name="pencil" [size]="15"></app-icon>
                    </button>
                  </div>
                </td>
              </tr>
              }
              }
            </tbody>
          </table>
        </div>
        }
      </div>
    </div>

    @if (editingId()) {
    <div class="confirm-overlay" (click)="editingId.set(null)">
      <div class="confirm-dialog" style="max-width:540px; width:95%; text-align:left;" (click)="$event.stopPropagation()">
        <button type="button" class="confirm-dialog-close-btn" (click)="editingId.set(null)" [disabled]="isSaving()" aria-label="Close">
          <app-icon name="x" [size]="18"></app-icon>
        </button>
        <h3 style="margin:0 0 1rem; font-size:1.125rem; font-weight:700; color:#041E42;">Edit Branch Details</h3>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.875rem;">
          <div style="grid-column:1 / -1;">
            <label class="form-label fw-semibold" style="font-size:13px;">Branch Name *</label>
            <input type="text" class="form-control" [value]="name()" (input)="name.set($any($event.target).value)" />
          </div>
          <div>
            <label class="form-label fw-semibold" style="font-size:13px;">Code</label>
            <input type="text" class="form-control" [value]="code()" (input)="code.set($any($event.target).value)" />
          </div>
          <div>
            <label class="form-label fw-semibold" style="font-size:13px;">Phone</label>
            <input type="text" class="form-control" [value]="phone()" (input)="phone.set($any($event.target).value)" />
          </div>
          <div>
            <label class="form-label fw-semibold" style="font-size:13px;">Email</label>
            <input type="email" class="form-control" [value]="email()" (input)="email.set($any($event.target).value)" />
          </div>
          <div>
            <label class="form-label fw-semibold" style="font-size:13px;">Address Line</label>
            <input type="text" class="form-control" [value]="street()" (input)="street.set($any($event.target).value)" placeholder="Street / Address line" />
          </div>
          <div>
            <label class="form-label fw-semibold" style="font-size:13px;">State</label>
            <select class="form-select" [value]="stateId() ?? ''" (change)="onStateChange($any($event.target).value ? +$any($event.target).value : null)">
              <option value="">-- Select State --</option>
              @for (st of states(); track st.id) {
              <option [value]="st.id">{{ st.name }}</option>
              }
            </select>
          </div>
          <div>
            <label class="form-label fw-semibold" style="font-size:13px;">City</label>
            <select class="form-select" [value]="cityId() ?? ''" (change)="cityId.set($any($event.target).value ? +$any($event.target).value : null)" [disabled]="!stateId()">
              <option value="">-- Select City --</option>
              @for (ct of cities(); track ct.id) {
              <option [value]="ct.id">{{ ct.name }}</option>
              }
            </select>
          </div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:0.75rem; margin-top:1.25rem;">
          <button type="button" class="btn btn-outline-secondary" [disabled]="isSaving()" (click)="editingId.set(null)">Cancel</button>
          <button type="button" class="create-btn" [disabled]="isSaving()" (click)="save()">
            {{ isSaving() ? 'Saving...' : 'Save Branch' }}
          </button>
        </div>
      </div>
    </div>
    }
  `,
})
export class ClientBranchesComponent implements OnInit {
  private readonly service = inject(ClientBranchesService);
  private readonly toastService = inject(ToastService);
  private readonly topbarService = inject(TopbarService);
  private readonly destroyRef = inject(DestroyRef);

  readonly branches = signal<ClientBranchItem[]>([]);
  readonly states = signal<{ id: number; name: string }[]>([]);
  readonly cities = signal<{ id: number; name: string }[]>([]);
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly name = signal('');
  readonly code = signal('');
  readonly phone = signal('');
  readonly email = signal('');
  readonly street = signal('');
  readonly stateId = signal<number | null>(null);
  readonly cityId = signal<number | null>(null);

  ngOnInit(): void {
    this.loadBranches();
    this.loadStates();
    this.topbarService.industryChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.loadBranches());
  }

  loadStates(): void {
    this.service.getStateDropdown().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => this.states.set(res.status ? (res.data ?? []) : []),
    });
  }

  onStateChange(id: number | null): void {
    this.stateId.set(id);
    this.cityId.set(null);
    this.cities.set([]);
    if (id) {
      this.service.getCityDropdown(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (res) => this.cities.set(res.status ? (res.data ?? []) : []),
      });
    }
  }

  loadBranches(): void {
    this.isLoading.set(true);
    this.service.getBranches().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.branches.set(res.status ? (res.data ?? []) : []);
      },
      error: () => this.isLoading.set(false),
    });
  }

  openEdit(branch: ClientBranchItem): void {
    this.editingId.set(branch.id);
    this.name.set(branch.name || '');
    this.code.set(branch.code || '');
    this.phone.set(branch.phone || '');
    this.email.set(branch.email || '');
    this.street.set(branch.street || '');
    this.stateId.set(branch.state_id ?? null);
    this.cityId.set(branch.city_id ?? null);
    this.cities.set([]);
    if (branch.state_id) {
      this.service.getCityDropdown(branch.state_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (res) => this.cities.set(res.status ? (res.data ?? []) : []),
      });
    }
  }

  save(): void {
    const id = this.editingId();
    if (!id || !this.name().trim()) {
      this.toastService.error('Branch name is required');
      return;
    }
    this.isSaving.set(true);
    this.service.updateBranch({
      id,
      name: this.name().trim(),
      code: this.code().trim() || null,
      phone: this.phone().trim() || null,
      email: this.email().trim() || null,
      street: this.street().trim() || null,
      state_id: this.stateId(),
      city_id: this.cityId(),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        if (!res.status) {
          this.toastService.error(res.message || 'Failed to update branch');
          return;
        }
        this.toastService.success(res.message || 'Branch updated');
        this.editingId.set(null);
        this.loadBranches();
      },
      error: (err: Error) => {
        this.isSaving.set(false);
        this.toastService.error(err.message || 'Failed to update branch');
      },
    });
  }
}
