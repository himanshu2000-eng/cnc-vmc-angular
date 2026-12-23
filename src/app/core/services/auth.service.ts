import { HttpClient } from '@angular/common/http';
import { Injectable, computed, signal } from '@angular/core';
import { Observable, firstValueFrom, from, of, throwError } from 'rxjs';
import { catchError, map, switchMap, tap } from 'rxjs/operators';
import {
  LoginApiResponse,
  AccessRights,
  PermissionMap,
  AdminSetup2FARequest,
  AdminSetup2FAPayload,
  AdminSetup2FAResponse,
  AdminVerify2FARequest,
  AdminVerify2FAPayload,
  AdminVerify2FAResponse,
  GoogleAccountsId,
  GoogleAccountsOauth2,
  GoogleAuthResult,
  GoogleTokenClient,
  GoogleTokenResponse,
  ResetLoginOtpResponse,
  SendForgotPasswordPayload,
  SendForgotPasswordResponse,
  SendOtpResponse,
} from '../models/auth.model';
import {
  User,
  UserRole,
  MyProfile,
  GetMyProfileResponse,
  formatProfileImageUrl,
} from '../models/user.model';
import { environment } from '../../../environments/environment';
import { toApiError } from '../utils/api-error.util';
import { encryptData, decryptData } from '../utils/encryption.util';
import {
  AUTH_TOKEN_KEY,
  USER_STORAGE_KEY,
  INDUSTRY_ID_KEY,
  BROWSER_CLOSED_TIMESTAMP_KEY,
  BROWSER_ACTIVE_TABS_KEY,
} from '../utils/storage-keys';

const GOOGLE_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

export type {
  GoogleAuthResult,
  GoogleTokenResponse,
  GoogleTokenClient,
  GoogleAccountsOauth2,
  GoogleAccountsId,
};

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOauth2;
        id?: GoogleAccountsId;
      };
    };
  }
}

// --- Auth Service ---

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  // --- State ---

  private readonly currentUserSignal = signal<User | null>(this.readStoredUser());
  readonly currentUser = this.currentUserSignal.asReadonly();

  private readonly industryIdSignal = signal<number | null>(this.readStoredIndustryId());
  readonly industryId = this.industryIdSignal.asReadonly();

  private googleScriptPromise: Promise<void> | null = null;
  private browserChallenge: string | null = null;
  private pendingBrowserEmail = '';
  private readonly currentTabId = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).substring(2) + Date.now().toString(36);

  constructor(private readonly http: HttpClient) {
    this.initSessionLifecycle();
  }

  // --- Computed ---

  get isAuthenticated(): boolean {
    return !!this.currentUserSignal();
  }

  readonly permissions = computed<PermissionMap>(() => {
    const accessRights = this.currentUserSignal()?.accessRights;
    return Object.entries(accessRights ?? {}).reduce<PermissionMap>((permissions, [key, value]) => {
      if (typeof value === 'boolean') {
        permissions[key] = value;
      }
      return permissions;
    }, {});
  });

  hasPermission(permission: string): boolean {
    return this.permissions()[permission] === true;
  }

  refreshAccessRights(): Observable<boolean> {
    const currentUser = this.currentUserSignal();
    if (!currentUser) {
      return of(true);
    }

    return this.http.get<AccessRights>(`${environment.endpointUrl}get-access-rights`).pipe(
      tap((accessRights) => {
        if (accessRights?.status !== false) {
          const latestUser = this.currentUserSignal() || currentUser;
          this.persistUser({ ...latestUser, accessRights });
        }
      }),
      map(() => true),
      catchError(() => of(true)),
    );
  }

  fetchMyProfile(): Observable<MyProfile | null> {
    const currentUser = this.currentUserSignal();
    if (!currentUser) {
      return of(null);
    }

    return this.http.get<GetMyProfileResponse>(`${environment.endpointUrl}get-my-profile`).pipe(
      tap((response) => {
        if (response?.status && response.data) {
          this.applyMyProfile(response.data);
        }
      }),
      map((response) => (response?.status && response.data ? response.data : null)),
      catchError(() => of(null)),
    );
  }

  applyMyProfile(profile: MyProfile): void {
    const currentUser = this.currentUserSignal();
    if (!currentUser) {
      return;
    }

    const formattedImageUrl = formatProfileImageUrl(profile.image_url);
    const updatedUser: User = {
      ...currentUser,
      id: profile.id != null ? String(profile.id) : currentUser.id,
      name: profile.name?.trim() || currentUser.name,
      email: profile.email?.trim() || currentUser.email,
      profileImageUrl: formattedImageUrl,
      profile: {
        ...profile,
        image_url: formattedImageUrl,
      },
    };

    this.persistUser(updatedUser);
  }

  readonly canManageProducts = computed(() => {
    return this.hasPermission('is_super_user') || this.hasPermission('client_manage_products');
  });

  readonly canViewProducts = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_products') ||
      this.hasPermission('client_view_products')
    );
  });

  readonly canManageFuelTypes = computed(() => {
    return this.hasPermission('is_super_user') || this.hasPermission('client_manage_fuel_types');
  });

  readonly canViewFuelTypes = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_fuel_types') ||
      this.hasPermission('client_view_fuel_types')
    );
  });

  readonly canViewProductsMenu = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_fuel_types') ||
      this.hasPermission('client_manage_products') ||
      this.hasPermission('client_view_fuel_types') ||
      this.hasPermission('client_view_products')
    );
  });

  readonly canManageCustomers = computed(() => {
    return this.hasPermission('is_super_user') || this.hasPermission('client_manage_customers');
  });

  readonly canViewCustomers = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_customers') ||
      this.hasPermission('client_view_customers')
    );
  });

  readonly canManageInvoices = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_invoices')
    );
  });

  readonly canCreateInvoices = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_invoices') ||
      this.hasPermission('client_create_invoice')
    );
  });

  readonly canManageVendors = computed(() => {
    return this.hasPermission('is_super_user') || this.hasPermission('client_manage_vendors');
  });

  readonly canViewVendors = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_vendors') ||
      this.hasPermission('client_view_vendors')
    );
  });

  readonly canManagePayments = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_payments')
    );
  });

  readonly canCreatePayments = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_payments') ||
      this.hasPermission('client_create_payment')
    );
  });

  readonly canManageBills = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_bills')
    );
  });

  readonly canCreateBills = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_bills') ||
      this.hasPermission('client_create_bill')
    );
  });

  readonly canManageShiftTypes = computed(() => {
    return this.hasPermission('is_super_user') || this.hasPermission('client_manage_shift_types');
  });

  readonly canViewShiftTypes = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_shift_types') ||
      this.hasPermission('client_view_shift_types')
    );
  });

  readonly canManagePaymentTypes = computed(() => {
    return this.hasPermission('is_super_user') || this.hasPermission('client_manage_payment_types');
  });

  readonly canInviteToChat = computed(() => {
    return this.hasPermission('is_super_user') || this.hasPermission('client_invite_to_chat');
  });

  readonly canChat = computed(() => {
    return this.hasPermission('is_super_user') || this.hasPermission('client_can_chat');
  });

  readonly canViewPaymentTypes = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_payment_types') ||
      this.hasPermission('client_view_payment_types')
    );
  });

  readonly canViewConfigurationMenu = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_shift_types') ||
      this.hasPermission('client_manage_payment_types') ||
      this.hasPermission('client_view_shift_types') ||
      this.hasPermission('client_view_payment_types')
    );
  });

  readonly canManageUsers = computed(() => {
    return this.hasPermission('is_super_user') || this.hasPermission('client_manage_users');
  });

  readonly canManageRoles = computed(() => {
    return this.hasPermission('is_super_user') || this.hasPermission('client_manage_roles');
  });

  readonly canManageBrowsers = computed(() => {
    return this.hasPermission('is_super_user') || this.hasPermission('client_manage_browsers');
  });

  readonly canViewBrowsers = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_browsers') ||
      this.hasPermission('client_view_browsers')
    );
  });

  readonly canManageLoadBrowsers = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_load_browser') ||
      this.hasPermission('client_manage_browsers')
    );
  });

  readonly canCreateLoadBrowsers = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_load_browser') ||
      this.hasPermission('client_create_load_browser') ||
      this.hasPermission('client_manage_browsers')
    );
  });

  readonly canViewOwnLoadBrowsers = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_load_browser') ||
      this.hasPermission('client_view_all_load_browser') ||
      this.hasPermission('client_view_own_load_browser') ||
      this.hasPermission('client_manage_browsers')
    );
  });

  readonly canViewLoadBrowsers = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_load_browser') ||
      this.hasPermission('client_create_load_browser') ||
      this.hasPermission('client_view_all_load_browser') ||
      this.hasPermission('client_view_own_load_browser') ||
      this.hasPermission('client_manage_browsers')
    );
  });

  readonly loadBrowserMustBeShiftMember = computed(() => {
    return (
      !this.hasPermission('is_super_user') &&
      !this.hasPermission('client_manage_browsers') &&
      this.hasPermission('client_load_browser_must_be_shift_member')
    );
  });

  readonly canManageBrowserSales = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_browser_sale') ||
      this.hasPermission('client_manage_browsers')
    );
  });

  readonly canViewBrowserSales = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_browser_sale') ||
      this.hasPermission('client_view_browser_sale') ||
      this.hasPermission('client_manage_browsers') ||
      this.hasPermission('client_view_browsers')
    );
  });

  readonly canCreateBrowserSaleInvoice = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_browsers')
    );
  });

  readonly canManageVehicles = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_vehicle') ||
      this.hasPermission('client_manage_browsers')
    );
  });

  readonly canViewVehicles = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_vehicle') ||
      this.hasPermission('client_view_vehicle') ||
      this.hasPermission('client_manage_browsers') ||
      this.hasPermission('client_view_browsers')
    );
  });

  readonly canViewBrowsersMenu = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_browsers') ||
      this.hasPermission('client_view_browsers') ||
      this.hasPermission('client_manage_browser_sale') ||
      this.hasPermission('client_view_browser_sale') ||
      this.hasPermission('client_manage_vehicle') ||
      this.hasPermission('client_view_vehicle')
    );
  });

  readonly canManageLayout = computed(() => {
    return this.hasPermission('is_super_user') || this.hasPermission('client_manage_layout');
  });

  readonly canViewLayout = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_layout') ||
      this.hasPermission('client_view_layout')
    );
  });

  readonly canManageVatReport = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_vat_report')
    );
  });

  readonly canManageGstReport = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_gst_report')
    );
  });

  readonly canManagePartnerLedger = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_partner_ledger')
    );
  });

  readonly canManageDssrReport = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_dssr_report')
    );
  });

  readonly canManageSalesRegister = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_sales_register')
    );
  });

  readonly canViewReportingMenu = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_vat_report') ||
      this.hasPermission('client_manage_gst_report') ||
      this.hasPermission('client_manage_partner_ledger') ||
      this.hasPermission('client_manage_dssr_report') ||
      this.hasPermission('client_manage_sales_register')
    );
  });

  readonly canManageOperation = computed(() => {
    return this.hasPermission('is_super_user') || this.hasPermission('client_manage_operation');
  });

  readonly canManageShifts = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_shift')
    );
  });

  readonly canCreateDeleteShifts = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_shift')
    );
  });

  readonly canShowEditShift = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_shift')
    );
  });

  readonly canEditShift = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_shift')
    );
  });

  readonly canViewShifts = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_view_own_shift') ||
      this.hasPermission('client_view_all_shift') ||
      this.hasPermission('client_manage_shift') ||
      this.hasPermission('client_view_shift_overview') ||
      this.hasPermission('client_create_debit_invoice') ||
      this.hasPermission('client_view_own_debit_invoice') ||
      this.hasPermission('client_view_all_debit_invoice') ||
      this.hasPermission('client_manage_debit_invoice') ||
      this.hasPermission('client_create_testing_transaction') ||
      this.hasPermission('client_view_testing_transaction') ||
      this.hasPermission('client_manage_testing_transaction') ||
      this.hasPermission('client_create_self_use_transaction') ||
      this.hasPermission('client_view_self_use_transaction') ||
      this.hasPermission('client_manage_self_use_transaction') ||
      this.hasPermission('client_create_transaction') ||
      this.hasPermission('client_view_own_transaction') ||
      this.hasPermission('client_view_all_transaction') ||
      this.hasPermission('client_manage_transaction') ||
      this.hasPermission('client_view_nozzle_and_collection_summary') ||
      this.hasPermission('client_manage_and_verify_transaction') ||
      this.hasPermission('client_create_product_sale') ||
      this.hasPermission('client_view_own_product_sale') ||
      this.hasPermission('client_view_all_product_sale') ||
      this.hasPermission('client_manage_product_sale') ||
      this.hasPermission('client_create_cash_handover') ||
      this.hasPermission('client_view_own_cash_handover') ||
      this.hasPermission('client_view_all_cash_handover') ||
      this.hasPermission('client_manage_cash_handover') ||
      this.hasPermission('client_create_load_browser') ||
      this.hasPermission('client_view_own_load_browser') ||
      this.hasPermission('client_view_all_load_browser') ||
      this.hasPermission('client_manage_load_browser')
    );
  });

  readonly canManageTransactions = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_transaction')
    );
  });

  readonly canCreateTransactions = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_transaction') ||
      this.hasPermission('client_create_transaction')
    );
  });

  readonly canViewShiftTransactions = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_transaction') ||
      this.hasPermission('client_create_transaction') ||
      this.hasPermission('client_view_all_transaction') ||
      this.hasPermission('client_view_own_transaction')
    );
  });

  readonly canManageProductSales = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_product_sale')
    );
  });

  readonly canCreateProductSales = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_product_sale') ||
      this.hasPermission('client_create_product_sale')
    );
  });

  readonly canViewShiftProductSales = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_product_sale') ||
      this.hasPermission('client_create_product_sale') ||
      this.hasPermission('client_view_all_product_sale') ||
      this.hasPermission('client_view_own_product_sale')
    );
  });

  readonly canManageCashHandovers = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_cash_handover')
    );
  });

  readonly canCreateCashHandovers = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_cash_handover') ||
      this.hasPermission('client_create_cash_handover')
    );
  });

  readonly canViewShiftCashHandovers = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_cash_handover') ||
      this.hasPermission('client_create_cash_handover') ||
      this.hasPermission('client_view_all_cash_handover') ||
      this.hasPermission('client_view_own_cash_handover')
    );
  });

  readonly canCreateNonRevenueInvoice = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_create_non_revenue_invoice')
    );
  });

  readonly canManageTestingTransactions = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_testing_transaction')
    );
  });

  readonly canCreateTestingTransactions = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_testing_transaction') ||
      this.hasPermission('client_create_testing_transaction')
    );
  });

  readonly canViewTestingTransactionList = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_testing_transaction') ||
      this.hasPermission('client_view_testing_transaction')
    );
  });

  readonly canViewShiftTestingTransactions = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_testing_transaction') ||
      this.hasPermission('client_create_testing_transaction') ||
      this.hasPermission('client_view_testing_transaction')
    );
  });

  readonly canManageSelfUseTransactions = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_self_use_transaction')
    );
  });

  readonly canCreateSelfUseTransactions = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_self_use_transaction') ||
      this.hasPermission('client_create_self_use_transaction')
    );
  });

  readonly canViewSelfUseTransactionList = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_self_use_transaction') ||
      this.hasPermission('client_view_self_use_transaction') ||
      this.hasPermission('client_create_self_use_transaction')
    );
  });

  readonly canViewShiftSelfUseTransactions = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_self_use_transaction') ||
      this.hasPermission('client_create_self_use_transaction') ||
      this.hasPermission('client_view_self_use_transaction')
    );
  });

  readonly canViewShiftOverview = computed(() => {
    return this.hasPermission('is_super_user') || this.hasPermission('client_view_shift_overview');
  });

  readonly canShowShiftOverviewTab = computed(() => {
    return this.canViewShiftOverview();
  });

  readonly canViewShiftNozzles = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_view_nozzle_and_collection_summary') ||
      this.hasPermission('client_view_nozzle_reading')
    );
  });

  readonly canManageDebitInvoices = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_debit_invoice')
    );
  });

  readonly canCreateDebitInvoices = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_debit_invoice') ||
      this.hasPermission('client_create_debit_invoice')
    );
  });

  readonly canViewShiftDebitInvoices = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_debit_invoice') ||
      this.hasPermission('client_view_all_debit_invoice') ||
      this.hasPermission('client_view_own_debit_invoice') ||
      this.hasPermission('client_create_debit_invoice')
    );
  });

  readonly canManageTankOperation = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_tank_operation')
    );
  });

  readonly canViewTankOperation = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_tank_operation') ||
      this.hasPermission('client_view_tank_operation')
    );
  });

  readonly canManageFuelPrices = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_fuel_prices')
    );
  });

  readonly canViewFuelPrices = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_manage_fuel_prices') ||
      this.hasPermission('client_view_fuel_prices')
    );
  });

  readonly canViewNozzleReading = computed(() => {
    return (
      this.hasPermission('is_super_user') ||
      this.hasPermission('client_view_nozzle_reading')
    );
  });

  readonly canManageClientChartOfAccounts = computed(() => {
    const accessRights = this.currentUserSignal()?.accessRights;
    if (!accessRights) {
      return false;
    }

    if (accessRights.is_super_user) {
      return true;
    }

    return accessRights.user_id === accessRights.subscription_mobile_user_id;
  });

  /**
   * Landing URL: client -> /cnc/dashboard.
   * Admin -> first sidebar item whose admin_manage_* permission is true.
   */
  getRedirectUrl(userType?: string): string {
    const type = (userType ?? this.currentUserSignal()?.type ?? '').toLowerCase().trim();
    if (type === 'client') return '/cnc/dashboard';

    const adminRoutes: { path: string; permission: string }[] = [
      { path: '/subscriptions', permission: 'admin_manage_subscription' },
      { path: '/roles', permission: 'admin_manage_roles' },
      { path: '/users', permission: 'admin_manage_users' },
      { path: '/customers/customers', permission: 'admin_manage_subscription' },
      { path: '/vendors/vendors', permission: 'admin_manage_subscription' },
      { path: '/industries', permission: 'admin_manage_subscription' },
      { path: '/master-data/fuel-company', permission: 'admin_manage_master_data' },
      { path: '/settings/general-settings', permission: 'admin_manage_settings' },
    ];

    return adminRoutes.find((route) => this.hasPermission(route.permission))?.path ?? '';
  }

  getDefaultReportingUrl(): string {
    if (this.canManageVatReport()) return '/reporting/vat';
    if (this.canManageGstReport()) return '/reporting/gst';
    if (this.canManagePartnerLedger()) return '/reporting/partner-ledger';
    if (this.canManageDssrReport()) return '/reporting/dssr';
    if (this.canManageSalesRegister()) return '/reporting/sales';
    return this.getRedirectUrl() || '/profile';
  }

  // --- Login Flow ---

  /**
   * Logs in via POST /login-user.
   * Encrypts email/password/auth_token before sending.
   * Decrypts name/email/login_token from response.
   * Returns user object with 2FA status and user type.
   */
  login(email: string, password: string | null, turnstileToken: string): Observable<{ user: User; requires2fa: boolean; userId?: number; userType?: string; twoFaEnabled?: boolean; message?: string }> {
    const trimmedEmail = email.trim();

    return from(
      this.performBrowserLogin(trimmedEmail, password, turnstileToken),
    ).pipe(catchError((error) => toApiError(error, 'Login failed')));
  }

  private async performBrowserLogin(email: string, password: string | null, turnstileToken: string): Promise<{ user: User; requires2fa: boolean; userId?: number; userType?: string; twoFaEnabled?: boolean; message?: string }> {
    if (!password) throw new Error('Enter your password.');
    const response = await firstValueFrom(this.http.post<{
      login_token?: string;
      challenge?: string;
      user_id?: number;
      user_type?: string;
      role_name?: string;
      industry_id?: number | null;
      name?: string;
      email?: string;
    }>(
      `${environment.endpointUrl}browser-auth/login`,
      { email, password, turnstile_token: environment.turnstileSiteKey ? turnstileToken : '' },
    ));
    const userType = (response.user_type || 'admin').toLowerCase().trim() === 'client' ? 'client' : 'admin';
    const roleName = response.role_name?.trim() || (userType === 'admin' ? 'Admin' : 'User');
    const industryId = response.industry_id != null && Number(response.industry_id) > 0 ? Number(response.industry_id) : null;
    this.pendingBrowserEmail = email;
    const user: User = {
      id: response.user_id ? String(response.user_id) : '',
      name: response.name?.trim() || email,
      email: response.email?.trim() || email,
      role: roleName,
      type: userType,
      stationName: '',
      industryId,
      authorizeToken: response.login_token || '',
    };
    if (response.login_token) {
      this.browserChallenge = null;
      this.persistAuthToken(response.login_token);
      if (industryId !== null) {
        this.setIndustryId(industryId);
      } else {
        this.setIndustryId(null);
      }
      this.persistUser(user);
      await firstValueFrom(this.refreshAccessRights());
      await firstValueFrom(this.fetchMyProfile());
      const latest = this.currentUserSignal();
      if (latest?.accessRights?.industry_id && Number(latest.accessRights.industry_id) > 0) {
        this.setIndustryId(Number(latest.accessRights.industry_id));
      }
      return { user: this.currentUserSignal() ?? user, requires2fa: false, userType };
    }
    if (!response.challenge || !response.user_id) throw new Error('Sign-in response was incomplete.');
    this.browserChallenge = response.challenge;
    return { user, requires2fa: true, userId: response.user_id, userType, twoFaEnabled: true };
  }

  readonly pendingResetToken = signal<string | null>(null);

  getPendingResetToken(): string | null {
    return this.pendingResetToken();
  }

  setPendingResetToken(token: string | null): void {
    this.pendingResetToken.set(token);
  }

  sendForgotPasswordLink(payload: SendForgotPasswordPayload): Observable<SendForgotPasswordResponse> {
    return from(this.performSendForgotPassword(payload)).pipe(
      catchError((error) => toApiError(error, 'Failed to send reset link')),
    );
  }

  private async performSendForgotPassword(
    payload: SendForgotPasswordPayload,
  ): Promise<SendForgotPasswordResponse> {
    const browserResponse = await firstValueFrom(this.http.post<{ status: boolean }>(
      `${environment.endpointUrl}browser-auth/forgot`,
      { email: payload.email.trim(), turnstile_token: environment.turnstileSiteKey ? payload.turnstile_token : '' },
    ));
    return { code: 0, status: browserResponse.status, message: 'If the address is registered, check your email for a reset link.' };
  }



  // --- Google Auth ---

  /**
   * Google login flow:
   * 1) Google sign-in to get ID token
   * 2) Call /login-user with encrypted email + auth_token + turnstile token
   */
  loginWithGoogle(turnstileToken: string): Observable<{ user: User; requires2fa: boolean; userId?: number; userType?: string; twoFaEnabled?: boolean; message?: string }> {
    if (!environment.googleClientId) {
      return throwError(() => new Error('Google Client ID is not configured'));
    }

    return from(this.signInWithGoogle()).pipe(
      switchMap((googleUser) =>
        from(this.performLogin(googleUser.email, null, googleUser.authToken, turnstileToken, true)),
      ),
      catchError((error) => toApiError(error, 'Google login failed')),
    );
  }

  /**
   * Log in directly with GoogleAuthResult (from Google GIS renderButton popup flow).
   */
  loginWithGoogleAuthResult(
    googleUser: GoogleAuthResult,
    turnstileToken: string,
  ): Observable<{ user: User; requires2fa: boolean; userId?: number; userType?: string; twoFaEnabled?: boolean; message?: string }> {
    return from(
      this.performLogin(googleUser.email, null, googleUser.authToken, turnstileToken, true),
    ).pipe(catchError((error) => toApiError(error, 'Google login failed')));
  }

  /**
   * Renders the standard Google Sign-In button into a DOM container.
   * Clicking this button opens the full Google account chooser popup window.
   */
  renderGoogleButton(
    container: HTMLElement,
    onSuccess: (result: GoogleAuthResult) => void,
    onClick?: () => void,
  ): Promise<void> {
    return this.loadGoogleIdentityScript().then(() => {
      const googleAccounts = window.google?.accounts?.id;
      if (!googleAccounts || !environment.googleClientId) return;

      googleAccounts.initialize({
        client_id: environment.googleClientId,
        callback: (response: { credential: string }) => {
          if (!response.credential) return;
          const payload = this.decodeJwt(response.credential);
          if (!payload.email) return;
          onSuccess({ email: payload.email, authToken: response.credential });
        },
        cancel_on_tap_outside: true,
      });

      googleAccounts.renderButton(container, {
        type: 'standard',
        shape: 'rectangular',
        theme: 'outline',
        text: 'continue_with',
        size: 'large',
        logo_alignment: 'center',
        width: container.offsetWidth || 380,
        click_listener: onClick,
      });
    });
  }

  // --- NEW Admin 2FA Methods ---

  /**
   * Reset Login OTP - POST /reset-login-otp
   * Resets the login OTP for a user
   * Payload: { user_id: number }
   */
  resetLoginOtp(userId: number): Observable<ResetLoginOtpResponse> {
    return from(this.performResetLoginOtp(userId)).pipe(
      catchError((error) => toApiError(error, 'Failed to reset login OTP'))
    );
  }

  private async performResetLoginOtp(userId: number): Promise<ResetLoginOtpResponse> {
    const payload = { user_id: userId };
    const encryptedRequest = await encryptData(JSON.stringify(payload));

    const response = await firstValueFrom(
      this.http.post<ResetLoginOtpResponse>(
        `${environment.endpointUrl}reset-login-otp`,
        { request: encryptedRequest },
      ),
    );

    if (!response) {
      throw new Error('Failed to reset login OTP: No response from server');
    }

    if (response.code !== 0 || response.status === false) {
      throw new Error(response.message || 'Failed to reset login OTP');
    }

    return response;
  }

  /**
   * Send OTP - POST /admin-send-otp
   * Sends OTP to user for 2FA setup/verification
   * Payload: { user_id: number }
   */
  sendOtp(userId: number): Observable<SendOtpResponse> {
    return from(this.performSendOtp(userId)).pipe(
      catchError((error) => toApiError(error, 'Failed to send OTP'))
    );
  }

  private async performSendOtp(userId: number): Promise<SendOtpResponse> {
    const payload = { user_id: userId };
    const encryptedRequest = await encryptData(JSON.stringify(payload));

    const response = await firstValueFrom(
      this.http.post<SendOtpResponse>(
        `${environment.endpointUrl}admin-send-otp`,
        { request: encryptedRequest },
      ),
    );

    if (!response) {
      throw new Error('Failed to send OTP: No response from server');
    }

    if (response.code !== 0 || response.status === false) {
      throw new Error(response.message || 'Failed to send OTP');
    }

    return response;
  }

  /**
   * Setup Admin 2FA - POST /admin-setup-2fa
   * Returns QR code, secret key, token, and timer for 2FA setup
   * Uses new API format with encrypted request wrapper
   */
  setupAdmin2FA(userId: number, email: string): Observable<AdminSetup2FAResponse> {
    return from(this.performSetupAdmin2FA(userId, email)).pipe(
      catchError((error) => toApiError(error, 'Failed to setup Admin 2FA'))
    );
  }

  private async performSetupAdmin2FA(userId: number, email: string): Promise<AdminSetup2FAResponse> {
    // Build the internal payload
    const setupPayload: AdminSetup2FAPayload = {
      user_id: userId,
      email: email
    };

    // Convert to JSON string and encrypt
    const encryptedRequest = await encryptData(JSON.stringify(setupPayload));

    // Wrap in the request format expected by the API
    const apiRequest: AdminSetup2FARequest = {
      request: encryptedRequest
    };

    const response = await firstValueFrom(
      this.http.post<AdminSetup2FAResponse>(
        `${environment.endpointUrl}admin-setup-2fa`,
        apiRequest,
      ),
    );

    if (!response) {
      throw new Error('Failed to setup Admin 2FA: No response from server');
    }

    if (response.code !== 0 || response.status === false) {
      throw new Error(response.message || 'Failed to setup Admin 2FA');
    }

    return response;
  }

  /**
   * Verify Admin 2FA - POST /admin-verify-2fa
   * Verifies OTP(s) and returns login token on success
   * Uses new API format with encrypted request wrapper
   */
  verifyAdmin2FA(verifyPayload: AdminVerify2FAPayload): Observable<AdminVerify2FAResponse> {
    return from(this.performVerifyAdmin2FA(verifyPayload)).pipe(
      catchError((error) => toApiError(error, 'Admin 2FA verification failed'))
    );
  }

  private async performVerifyAdmin2FA(verifyPayload: AdminVerify2FAPayload): Promise<AdminVerify2FAResponse> {
    if (this.browserChallenge) {
      const response = await firstValueFrom(this.http.post<{ login_token: string }>(
        `${environment.endpointUrl}browser-auth/verify`,
        { challenge: this.browserChallenge, auth_otp: verifyPayload.auth_otp, otp: verifyPayload.otp || '' },
      ));
      if (!response.login_token) throw new Error('Verification failed.');
      this.browserChallenge = null;
      return { code: 0, status: true, login_token: response.login_token };
    }
    // Convert to JSON string and encrypt
    const encryptedRequest = await encryptData(JSON.stringify(verifyPayload));

    // Wrap in the request format expected by the API
    const apiRequest: AdminVerify2FARequest = {
      request: encryptedRequest
    };

    const response = await firstValueFrom(
      this.http.post<AdminVerify2FAResponse>(
        `${environment.endpointUrl}admin-verify-2fa`,
        apiRequest,
      ),
    );

    if (!response) {
      throw new Error('Admin 2FA verification failed: No response from server');
    }

    if (response.code !== 0 || response.status === false) {
      throw new Error(response.message || 'Admin 2FA verification failed');
    }

    return response;
  }

  /**
   * Complete login after successful NEW Admin 2FA verification
   * Handles the new response format with encrypted name, email, and login_token
   */
  async completeAdmin2FALogin(verifyResponse: AdminVerify2FAResponse, userId: number): Promise<User> {
    // Decrypt response fields
    const decryptedName = verifyResponse.name ? await decryptData(verifyResponse.name) : this.pendingBrowserEmail;
    const decryptedEmail = verifyResponse.email ? await decryptData(verifyResponse.email) : this.pendingBrowserEmail;
    const token = verifyResponse.login_token?.trim() || '';

    const loggedInUser: User = {
      id: String(userId),
      name: decryptedName,
      email: decryptedEmail,
      role: 'Admin', // Admin 2FA is only for admin users
      type: 'admin',
      stationName: '', // Will be set later
      industryId: null, // Will be set later
      authorizeToken: token,
    };

    this.persistAuthToken(loggedInUser.authorizeToken);
    this.persistUser(loggedInUser);
    await firstValueFrom(this.refreshAccessRights());
    await firstValueFrom(this.fetchMyProfile());

    return this.currentUserSignal() ?? loggedInUser;
  }

  // --- Logout ---

  logout(): void {
    if (localStorage.getItem(AUTH_TOKEN_KEY)) {
      this.http.post(environment.endpointUrl + 'browser-auth/logout', {}).subscribe({ error: () => undefined });
    }
    this.clearLocalSession();
    this.currentUserSignal.set(null);
    this.industryIdSignal.set(null);
  }

  // --- Stored Values ---

  getStoredUserEmail(): string {
    return this.readStoredUser()?.email?.trim() || '';
  }

  getStoredIndustryId(): number | null {
    return this.industryIdSignal() ?? this.readStoredIndustryId();
  }

  getAuthToken(): string | null {
    const stored = localStorage.getItem(AUTH_TOKEN_KEY)?.trim();
    return stored || this.currentUserSignal()?.authorizeToken?.trim() || null;
  }

  setIndustryId(industryId: number | null): void {
    const parsedIndustryId = this.parseIndustryId(industryId);
    this.persistIndustryId(parsedIndustryId);
    this.industryIdSignal.set(parsedIndustryId);

    const currentUser = this.currentUserSignal();
    if (currentUser && currentUser.industryId !== parsedIndustryId) {
      this.persistUser({ ...currentUser, industryId: parsedIndustryId });
    }
  }

  setStationName(stationName: string): void {
    const currentUser = this.currentUserSignal();
    if (currentUser) {
      this.persistUser({ ...currentUser, stationName });
    }
  }
  // --- Private: Login API ---

  private async performLogin(
    email: string,
    password: string | null,
    authToken: string | null,
    turnstileToken: string,
    isGoogleLogin: boolean = false,
  ): Promise<{ user: User; requires2fa: boolean; userId?: number; userType?: string; twoFaEnabled?: boolean; message?: string }> {
    // Encrypt sensitive fields
    const encryptedEmail = await encryptData(email);
    const encryptedPassword = password ? await encryptData(password) : null;
    const encryptedAuthToken = authToken ? await encryptData(authToken) : null;

    const response = await firstValueFrom(
      this.http.post<LoginApiResponse>(
        `${environment.endpointUrl}login-user`,
        {
          email: encryptedEmail,
          password: encryptedPassword,
          auth_token: encryptedAuthToken,
          turnstile_token: turnstileToken,
        },
      ),
    );

    if (!response) {
      throw new Error('Login failed: No response from server');
    }

    if (response.status === false) {
      throw new Error(response.message || 'Login failed');
    }

    // Check if 2FA is required (Google Login does not require 2FA; only admin password logins do)
    const userType = response.type?.toLowerCase() || 'admin';
    const requires2fa = !isGoogleLogin && !authToken && userType === 'admin';

    if (requires2fa) {
      // Return user ID for 2FA setup/verification, don't complete login yet
      return {
        user: {
          id: response.id != null ? String(response.id) : '',
          name: '',
          email: email,
          role: this.mapUserRole(response.role),
          stationName: '',
          industryId: null,
          authorizeToken: '',
        },
        requires2fa: true,
        userId: response.id,
        userType: userType,
        message: response.message,
        twoFaEnabled: Boolean(
          response['2fa'] === true ||
          (response['2fa'] as any) === 1 ||
          (response['2fa'] as any) === '1' ||
          (response['2fa'] as any) === 'true' ||
          response.two_factor_authentication === true ||
          (response.two_factor_authentication as any) === 1 ||
          (response.two_factor_authentication as any) === '1' ||
          (response.two_factor_authentication as any) === 'true'
        ),
      };
    }

    // Decrypt response fields
    const decryptedName = response.name ? await decryptData(response.name) : '';
    const decryptedEmail = response.email ? await decryptData(response.email) : email;
    const token = response.login_token?.trim() || '';

    const loggedInUser: User = {
      id: response.id != null ? String(response.id) : '',
      name: decryptedName,
      email: decryptedEmail,
      role: this.mapUserRole(response.role),
      type: userType,
      stationName: '', // Not provided by new API - will be set later
      industryId: null, // Not provided by new API - will be set later
      authorizeToken: token,
    };

    this.persistAuthToken(loggedInUser.authorizeToken);
    this.persistUser(loggedInUser);
    await firstValueFrom(this.refreshAccessRights());
    await firstValueFrom(this.fetchMyProfile());

    return {
      user: this.currentUserSignal() ?? loggedInUser,
      requires2fa: false,
      userType: userType,
      message: response.message || 'Logged in successfully!',
    };
  }

  // --- Private: Google Auth ---

  private async signInWithGoogle(): Promise<GoogleAuthResult> {
    await this.loadGoogleIdentityScript();

    const googleAccounts = window.google?.accounts;
    if (!googleAccounts) {
      throw new Error('Google Sign-In is unavailable');
    }

    // Google Identity Services credential flow. `response.credential` is a real
    // signed OIDC ID token (JWT) — this is what the backend needs.
    //
    // NOTE: `google.accounts.oauth2.initTokenClient` (the implicit OAuth2 flow
    // that used to be used here) can ONLY ever return an `access_token`. Google
    // does not issue an `id_token` from that endpoint no matter which scopes are
    // requested, which is why the backend kept receiving `access_token` and
    // rejecting it. This credential flow is the one that actually issues an
    // `id_token`, so it's used exclusively now.
    if (!googleAccounts.id) {
      throw new Error('Google Sign-In is unavailable');
    }

    return new Promise<GoogleAuthResult>((resolve, reject) => {
      googleAccounts.id!.initialize({
        client_id: environment.googleClientId,
        callback: (response: { credential: string }) => {
          if (!response.credential) {
            reject(new Error('Google sign-in failed'));
            return;
          }
          const payload = this.decodeJwt(response.credential);
          if (!payload.email) {
            reject(new Error('Google account email is required'));
            return;
          }
          // response.credential IS the id_token — send this as-is to the backend.
          resolve({ email: payload.email, authToken: response.credential });
        },
        cancel_on_tap_outside: true,
        use_fedcm_for_prompt: true,
      });

      googleAccounts.id!.prompt((notification: any) => {
        const dismissed =
          notification?.isNotDisplayed?.() ||
          notification?.isSkippedMoment?.();
        if (dismissed) {
          reject(new Error('Google sign-in was cancelled or blocked. Please allow pop-ups/third-party cookies for this site and try again.'));
        }
      });
    });
  }

  private decodeJwt(token: string): { email?: string; sub?: string } {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((char) => '%' + ('00' + char.charCodeAt(0).toString(16)).slice(-2))
          .join(''),
      );
      return JSON.parse(jsonPayload);
    } catch {
      return {};
    }
  }

  private loadGoogleIdentityScript(): Promise<void> {
    if (window.google?.accounts?.oauth2 || window.google?.accounts?.id) {
      return Promise.resolve();
    }

    if (this.googleScriptPromise) {
      return this.googleScriptPromise;
    }

    this.googleScriptPromise = new Promise<void>((resolve, reject) => {
      const existingScript = document.querySelector<HTMLScriptElement>(
        `script[src="${GOOGLE_SCRIPT_SRC}"]`,
      );
      if (existingScript) {
        existingScript.addEventListener('load', () => resolve(), { once: true });
        existingScript.addEventListener(
          'error',
          () => reject(new Error('Failed to load Google Sign-In')),
          { once: true },
        );
        return;
      }

      const googleScript = document.createElement('script');
      googleScript.src = GOOGLE_SCRIPT_SRC;
      googleScript.async = true;
      googleScript.onload = () => resolve();
      googleScript.onerror = () => {
        this.googleScriptPromise = null;
        reject(new Error('Failed to load Google Sign-In'));
      };
      document.head.appendChild(googleScript);
    });

    return this.googleScriptPromise;
  }

  /** Returns live `user_role` directly from API. */
  private mapUserRole(userRole: string): UserRole {
    return String(userRole ?? '').trim();
  }

  // --- Private: Persistence ---

  private persistUser(user: User): void {
    localStorage.setItem(
      USER_STORAGE_KEY,
      JSON.stringify({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        type: user.type,
        stationName: user.stationName,
        industryId: user.industryId,
        accessRights: user.accessRights,
        profileImageUrl: user.profileImageUrl,
        profile: user.profile,
      }),
    );
    this.registerTab();
    this.currentUserSignal.set(user);
  }

  private persistAuthToken(authToken: string): void {
    const trimmedToken = authToken.trim();
    if (trimmedToken) {
      localStorage.setItem(AUTH_TOKEN_KEY, trimmedToken);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  }

  private persistIndustryId(industryId: number | null): void {
    if (industryId != null && industryId > 0) {
      localStorage.setItem(INDUSTRY_ID_KEY, String(industryId));
    } else {
      localStorage.removeItem(INDUSTRY_ID_KEY);
    }
  }

  // --- Private: Reading from Storage ---

  private readStoredIndustryId(): number | null {
    const storedIndustryId = this.parseIndustryId(localStorage.getItem(INDUSTRY_ID_KEY));
    if (storedIndustryId) return storedIndustryId;
    return this.readStoredUser()?.industryId ?? null;
  }

  private readStoredUser(): User | null {
    try {
      this.validateSessionLiveness();
      const storedUserJson = localStorage.getItem(USER_STORAGE_KEY);
      if (!storedUserJson) return null;

      const partialUser = JSON.parse(storedUserJson) as Partial<User>;
      if (!partialUser?.email) {
        localStorage.removeItem(USER_STORAGE_KEY);
        return null;
      }

      const storedAuthToken = localStorage.getItem(AUTH_TOKEN_KEY)?.trim() || '';

      return {
        id: String(partialUser.id || ''),
        name: String(partialUser.name || partialUser.email),
        email: String(partialUser.email),
        role: this.mapUserRole(String(partialUser.role || '')),
        type: partialUser.type ? String(partialUser.type) : undefined,
        stationName: String(partialUser.stationName || 'Fuel station'),
        industryId: this.parseIndustryId(partialUser.industryId),
        authorizeToken: storedAuthToken,
        accessRights: partialUser.accessRights,
        profileImageUrl: partialUser.profileImageUrl ?? null,
        profile: partialUser.profile ?? null,
      };
    } catch {
      localStorage.removeItem(USER_STORAGE_KEY);
      return null;
    }
  }

  // --- Private: Utilities ---

  private parseIndustryId(value: unknown): number | null {
    const parsedId = Number(value);
    return Number.isFinite(parsedId) && parsedId > 0 ? parsedId : null;
  }

  // --- Private: Browser Session Liveness & Tab Lifecycle ---

  /**
   * Checks whether all browser tabs were closed for more than the 5-second grace period.
   * If yes, clears stored session credentials so the user is logged out upon browser restart.
   * If reopened within 5 seconds (such as a page reload/refresh or quick browser restart), preserves the session.
   */
  private validateSessionLiveness(): void {
    if (typeof window === 'undefined') return;

    const now = Date.now();
    const closedTimestampStr = localStorage.getItem(BROWSER_CLOSED_TIMESTAMP_KEY);

    if (closedTimestampStr) {
      const closedAt = Number(closedTimestampStr);
      if (!Number.isNaN(closedAt) && now - closedAt > 5000) {
        this.clearLocalSession();
        return;
      }
      // Reopened within 5-second window (e.g. F5 refresh or reopen browser in <= 5s) -> keep session and clear marker
      localStorage.removeItem(BROWSER_CLOSED_TIMESTAMP_KEY);
      return;
    }

    // Secondary safety check for abrupt process kill or crash:
    const tabsRaw = localStorage.getItem(BROWSER_ACTIVE_TABS_KEY);
    if (tabsRaw) {
      try {
        const tabs: Record<string, number> = JSON.parse(tabsRaw);
        const timestamps = Object.values(tabs);
        if (timestamps.length > 0) {
          const newestHeartbeat = Math.max(...timestamps);
          // Heartbeat interval is 1s. If the last active tab heartbeat is older than 7000ms,
          // it means no tab was running for more than 5 seconds -> clear session
          if (now - newestHeartbeat > 7000) {
            this.clearLocalSession();
            return;
          }
        }
      } catch {
        // ignore parse error
      }
    }
  }

  private clearLocalSession(): void {
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(INDUSTRY_ID_KEY);
    localStorage.removeItem(BROWSER_CLOSED_TIMESTAMP_KEY);
    localStorage.removeItem(BROWSER_ACTIVE_TABS_KEY);
  }

  private initSessionLifecycle(): void {
    if (typeof window === 'undefined') return;

    this.registerTab();

    // Heartbeat every 1 second to keep active tab status fresh in localStorage
    setInterval(() => {
      this.heartbeatTab();
    }, 1000);

    // Cross-tab synchronization: if another tab closes and sets closed timestamp,
    // but this tab is still active and logged in, clear that closed timestamp immediately
    window.addEventListener('storage', (event) => {
      if (event.key === BROWSER_CLOSED_TIMESTAMP_KEY && event.newValue) {
        if (this.currentUserSignal()) {
          localStorage.removeItem(BROWSER_CLOSED_TIMESTAMP_KEY);
        }
      }
    });

    const handleUnload = () => {
      this.unregisterTab();
    };

    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);
  }

  private registerTab(): void {
    if (!localStorage.getItem(AUTH_TOKEN_KEY)) return;
    const now = Date.now();
    const tabs = this.getActiveTabs(now);
    tabs[this.currentTabId] = now;
    localStorage.setItem(BROWSER_ACTIVE_TABS_KEY, JSON.stringify(tabs));
    localStorage.removeItem(BROWSER_CLOSED_TIMESTAMP_KEY);
  }

  private heartbeatTab(): void {
    if (!this.currentUserSignal()) return;
    const now = Date.now();
    const tabs = this.getActiveTabs(now);
    tabs[this.currentTabId] = now;
    localStorage.setItem(BROWSER_ACTIVE_TABS_KEY, JSON.stringify(tabs));
    localStorage.removeItem(BROWSER_CLOSED_TIMESTAMP_KEY);
  }

  private unregisterTab(): void {
    if (!localStorage.getItem(AUTH_TOKEN_KEY)) return;

    const now = Date.now();
    const tabs = this.getActiveTabs(now);
    delete tabs[this.currentTabId];

    const remainingTabIds = Object.keys(tabs);
    if (remainingTabIds.length === 0) {
      // Last open tab is closing: set timestamp for the 5-second grace period
      localStorage.setItem(BROWSER_CLOSED_TIMESTAMP_KEY, now.toString());
      localStorage.removeItem(BROWSER_ACTIVE_TABS_KEY);
    } else {
      localStorage.setItem(BROWSER_ACTIVE_TABS_KEY, JSON.stringify(tabs));
    }
  }

  private getActiveTabs(now: number): Record<string, number> {
    try {
      const raw = localStorage.getItem(BROWSER_ACTIVE_TABS_KEY);
      if (!raw) return {};
      const parsed: Record<string, number> = JSON.parse(raw);
      const valid: Record<string, number> = {};
      for (const [id, lastTime] of Object.entries(parsed)) {
        // Since heartbeat runs every 1 second, a tab with a heartbeat within 2.5 seconds is active
        if (now - Number(lastTime) <= 2500) {
          valid[id] = Number(lastTime);
        }
      }
      return valid;
    } catch {
      return {};
    }
  }
}
