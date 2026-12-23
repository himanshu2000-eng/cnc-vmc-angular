import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { CncShopfloorService } from '../../modules/cnc-shopfloor/cnc-shopfloor.service';

/**
 * Route guard enforcing granular database-driven RBAC permissions
 * (e.g. `data: { permission: 'cnc.permission.manage' }`).
 */
export const rbacPermissionGuard: CanActivateFn = async (route) => {
  const requiredPermission = route.data?.['permission'] as string | undefined;
  if (!requiredPermission) {
    return true;
  }

  const authService = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);
  const cncApi = inject(CncShopfloorService);

  if (!authService.getAuthToken()) {
    return router.createUrlTree(['/login']);
  }

  if (authService.hasPermission('is_super_user')) {
    return true;
  }

  try {
    const res = await firstValueFrom(cncApi.getMyPermissions());
    const effective = res?.data?.effective_permissions ?? [];
    if (res?.data?.is_admin || effective.includes(requiredPermission)) {
      return true;
    }
    toast.error(`Access denied: requires '${requiredPermission}'.`);
    return router.createUrlTree(['/cnc/dashboard']);
  } catch {
    toast.error('Unable to verify permissions for this screen.');
    return false;
  }
};

