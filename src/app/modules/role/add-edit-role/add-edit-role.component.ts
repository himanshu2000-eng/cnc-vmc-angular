import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { take } from 'rxjs';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { UserRoleListItem } from '../roles.model';
import { RolesService } from '../roles.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-add-edit-role',
  templateUrl: './add-edit-role.component.html',
  styleUrl: './add-edit-role.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditRoleComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly fb = inject(FormBuilder);
  private readonly rolesService = inject(RolesService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() role: UserRoleListItem | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);
  private readonly formRevision = signal(0);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    admin_manage_users: [false],
    admin_manage_roles: [false],
    admin_manage_master_data: [false],
    admin_manage_subscription: [false],
    admin_manage_settings: [false],
  });

  readonly isUpdateDirty = computed(() => {
    this.formRevision();
    if (!this.role) return false;
    const value = this.form.getRawValue();
    return (
      value.name.trim() !== this.role.name ||
      value.admin_manage_users !== (this.role.admin_manage_users || false) ||
      value.admin_manage_roles !== (this.role.admin_manage_roles || false) ||
      value.admin_manage_master_data !== (this.role.admin_manage_master_data || false) ||
      value.admin_manage_subscription !== (this.role.admin_manage_subscription || false) ||
      value.admin_manage_settings !== (this.role.admin_manage_settings || false)
    );
  });

  get isEditMode(): boolean {
    return !!this.role;
  }

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.formRevision.update((r) => r + 1);
    });
  }

  ngOnInit(): void {
    if (this.role) {
      this.originalData = JSON.parse(JSON.stringify(this.role));
      this.form.patchValue({
        name: this.role.name,
        admin_manage_users: this.role.admin_manage_users || false,
        admin_manage_roles: this.role.admin_manage_roles || false,
        admin_manage_master_data: this.role.admin_manage_master_data || false,
        admin_manage_subscription: this.role.admin_manage_subscription || false,
        admin_manage_settings: this.role.admin_manage_settings || false,
      });
      this.formRevision.update((r) => r + 1);
    }
  }

  close(): void {
    if (this.isSubmitting()) return;
    this.activeModal.dismiss();
  }

  save(): void {
    if (this.role && !this.isUpdateDirty()) {
      this.toastService.info('No changes detected');
      this.activeModal.close(false);
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const nameControl = this.form.controls.name;
      if (nameControl.invalid) {
        this.toastService.error('Role Name Is Required');
      }
      return;
    }

    const formValue = this.form.getRawValue();
    if (!formValue.name || formValue.name.trim() === '') {
      this.toastService.error('Role Name Is Required');
      return;
    }

    this.isSubmitting.set(true);

    if (this.role) {
      const updatePayload: any = {
        id: this.role.id,
      };

      const nameTrimmed = formValue.name.trim();
      const origName = String(this.originalData['name'] ?? '').trim();
      if (nameTrimmed !== origName) {
        updatePayload.name = nameTrimmed;
      }

      const booleanKeys = [
        'admin_manage_users',
        'admin_manage_roles',
        'admin_manage_master_data',
        'admin_manage_subscription',
        'admin_manage_settings',
      ] as const;

      booleanKeys.forEach((key) => {
        const cur = Boolean(formValue[key]);
        const orig = Boolean(this.originalData[key]);
        if (cur !== orig) {
          updatePayload[key] = cur;
        }
      });

      if (Object.keys(updatePayload).length <= 1) {
        this.isSubmitting.set(false);
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.rolesService.updateUserRole(updatePayload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (response) => {
          this.isSubmitting.set(false);
          if (response.status) {
            this.toastService.success(response.message || 'User Role Updated Successfully');
            this.activeModal.close(true);
          } else {
            this.toastService.error(response.message?.trim() || 'Failed to update user role');
          }
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          if (error.message.includes('422') || error.message.includes('validation')) {
            this.toastService.error(error.message || 'Validation Error. Please Check Your Inputs.');
          } else {
            this.toastService.error(error.message);
          }
        },
      });
    } else {
      const createPayload = {
        name: formValue.name.trim(),
        admin_manage_users: formValue.admin_manage_users,
        admin_manage_roles: formValue.admin_manage_roles,
        admin_manage_master_data: formValue.admin_manage_master_data,
        admin_manage_subscription: formValue.admin_manage_subscription,
        admin_manage_settings: formValue.admin_manage_settings,
      };

      this.rolesService.createUserRole(createPayload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (response) => {
          this.isSubmitting.set(false);
          if (response.status) {
            this.toastService.success(response.message || 'User Role Created Successfully');
            this.activeModal.close(true);
          } else {
            this.toastService.error(response.message?.trim() || 'Failed to create user role');
          }
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          if (error.message.includes('422') || error.message.includes('validation')) {
            this.toastService.error(error.message || 'Validation Error. Please Check Your Inputs.');
          } else {
            this.toastService.error(error.message);
          }
        },
      });
    }
  }
}
