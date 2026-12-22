import { CanDeactivateFn } from '@angular/router';
import { ComponentCanDeactivate } from '../models/guard.model';

export type { ComponentCanDeactivate };

export const pendingChangesGuard: CanDeactivateFn<ComponentCanDeactivate> = (component) => {
  return component?.canDeactivate ? component.canDeactivate() : true;
};
