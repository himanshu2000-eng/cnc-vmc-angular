import { Params, Router } from '@angular/router';

export type EntityLinkType =
  | 'client-customer'
  | 'client-invoice'
  | 'client-payment'
  | 'client-journal-entry'
  | 'admin-journal-entry'
  | 'client-vendor'
  | 'client-bill'
  | 'client-vendor-payment'
  | 'customer'
  | 'fuel-station'
  | 'subscription'
  | 'invoice'
  | 'payment'
  | 'vendor'
  | 'bill'
  | 'vendor-payment'
  | 'fuel-company'
  | 'user';

export type EntityRouteBuilder = (id: number) => (string | number)[];

export const ENTITY_ROUTES: Record<EntityLinkType, EntityRouteBuilder> = {
  'client-customer': (id) => ['/client-customers', 'customers', 'details', id],
  'client-invoice': (id) => ['/client-customers', 'invoices', 'details', id],
  'client-payment': (id) => ['/client-customers', 'payments', 'details', id],
  'client-journal-entry': (id) => ['/client-accounting', 'journal-entries', 'details', id],
  'admin-journal-entry': (id) => ['/accounting', 'journal-entries', 'details', id],
  'client-vendor': (id) => ['/client-vendor', 'vendors', 'details', id],
  'client-bill': (id) => ['/client-vendor', 'bills', 'details', id],
  'client-vendor-payment': (id) => ['/client-vendor', 'payments', 'details', id],
  'customer': (id) => ['/customers', 'customers', 'details', id],
  'fuel-station': (id) => ['/industries', 'details', id],
  'subscription': (id) => ['/subscriptions', 'details', id],
  'invoice': (id) => ['/customers', 'invoices', 'details', id],
  'payment': (id) => ['/customers', 'payments', 'details', id],
  'vendor': (id) => ['/vendors', 'vendors', 'details', id],
  'bill': (id) => ['/vendors', 'bills', 'details', id],
  'vendor-payment': (id) => ['/vendors', 'payments', 'details', id],
  'fuel-company': (id) => ['/master-data', 'fuel-company', id],
  'user': (id) => ['/users', 'details', id],
};

export function buildEntityRoute(
  entity: EntityLinkType | null | undefined,
  id: number | string | null | undefined,
): (string | number)[] | null {
  if (!entity || id === null || id === undefined || id === '') return null;
  const recordId = Number(id);
  if (!Number.isFinite(recordId) || recordId <= 0) return null;
  return ENTITY_ROUTES[entity]?.(recordId) ?? null;
}

/** "Where did I come from". Destination breadcrumb: label / recordLabel / <current record> */
export interface EntityLinkOrigin {
  /** First breadcrumb segment (the list), e.g. "Invoices" */
  label: string;
  /** Where the first segment navigates to */
  commands: (string | number)[];
  /** Optional query params when navigating back to the first segment */
  queryParams?: Params;
  iconSrc?: string;
  /** Second breadcrumb segment (the record we came from), e.g. "INV/0001" */
  recordLabel?: string | null;
  /** Where the second segment navigates to */
  recordCommands?: (string | number)[];
  /** Optional query params when navigating back to the second segment */
  recordQueryParams?: Params;
  /** Router state to pass when navigating back to the origin record */
  recordState?: Record<string, unknown>;
}

export const ENTITY_LINK_ORIGIN_KEY = 'entityLinkOrigin';

/** Call in a destination page's ngOnInit. Returns null if the page was not opened via an entity link. */
export function readEntityLinkOrigin(router: Router): EntityLinkOrigin | null {
  const state = (router.getCurrentNavigation()?.extras.state ?? history.state) as
    | Record<string, unknown>
    | null
    | undefined;
  const origin = state?.[ENTITY_LINK_ORIGIN_KEY] as EntityLinkOrigin | undefined;
  return origin && Array.isArray(origin.commands) ? origin : null;
}
