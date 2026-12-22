import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { BehaviorSubject, Observable, Subject, firstValueFrom, from, throwError } from 'rxjs';
import { catchError, filter, shareReplay, skip } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { toApiError } from '../../../core/utils/api-error.util';
import { AuthService } from '../../../core/services/auth.service';
import {
  AccessBranchListResponse,
  AccessIndustryListResponse,
  ChangeIndustryResponse,
  ComputeStandardDensityRequest,
  ComputeStandardDensityResponse,
  SwitchBranchResponse,
  TopbarBranch,
  TopbarStation,
} from './topbar.model';

@Injectable({
  providedIn: 'root',
})
export class TopbarService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private accessIndustryList$: Observable<AccessIndustryListResponse> | null = null;
  private accessBranchList$: Observable<AccessBranchListResponse> | null = null;

  readonly currentUser = this.authService.currentUser;
  readonly industryId = this.authService.industryId;
  private readonly selectedIndustrySubject = new BehaviorSubject<number | null>(
    this.authService.getStoredIndustryId(),
  );
  private readonly selectedBranchSubject = new BehaviorSubject<number | null>(null);
  readonly selectedBranch$ = this.selectedBranchSubject.asObservable();
  readonly branchChanged$ = this.selectedBranch$.pipe(
    skip(1),
    filter((branchId): branchId is number => branchId !== null && branchId > 0),
  );
  /** Emits the current station immediately and again whenever the topbar selection changes. */
  readonly selectedIndustry$ = this.selectedIndustrySubject.asObservable();
  /** Emits only future valid station selections, for active Client pages to reload their data. */
  readonly industryChanged$ = this.selectedIndustry$.pipe(
    skip(1),
    filter((industryId): industryId is number => industryId !== null && industryId > 0),
  );
  private readonly industryListRefreshSubject = new Subject<void>();
  readonly industryListRefreshRequested$ = this.industryListRefreshSubject.asObservable();

  private readonly manualProfileImage = signal<string | null | undefined>(undefined);

  readonly profileImageUrl = computed<string | null>(() => {
    const manual = this.manualProfileImage();
    if (manual !== undefined) {
      return manual;
    }
    return this.authService.currentUser()?.profileImageUrl ?? null;
  });

  setProfileImage(imageUrl: string | null): void {
    this.manualProfileImage.set(imageUrl?.trim() || null);
  }

  /** Shared across topbar + pages so refresh does not fire duplicate HTTP calls. */
  getAccessIndustryList(force = false): Observable<AccessIndustryListResponse> {
    if (force || !this.accessIndustryList$) {
      this.accessIndustryList$ = this.http
        .get<AccessIndustryListResponse>(`${environment.endpointUrl}get-access-industry-list`)
        .pipe(
          catchError((error) => {
            this.accessIndustryList$ = null;
            return throwError(() => error);
          }),
          shareReplay({ bufferSize: 1, refCount: false }),
        );
    }
    return this.accessIndustryList$;
  }

  clearAccessIndustryListCache(): void {
    this.accessIndustryList$ = null;
  }

  changeIndustry(recId: number): Observable<ChangeIndustryResponse> {
    this.accessBranchList$ = null;
    return this.http.post<ChangeIndustryResponse>(`${environment.endpointUrl}change-industry`, {
      rec_id: recId,
    });
  }

  getAccessBranchList(force = false): Observable<AccessBranchListResponse> {
    if (force || !this.accessBranchList$) {
      this.accessBranchList$ = this.http
        .post<AccessBranchListResponse>(`${environment.endpointUrl}get-access-branch-list`, {
          industry_id: this.authService.getStoredIndustryId(),
        })
        .pipe(
          catchError((error) => {
            this.accessBranchList$ = null;
            return throwError(() => error);
          }),
          shareReplay({ bufferSize: 1, refCount: false }),
        );
    }
    return this.accessBranchList$;
  }

  switchBranch(branchId: number): Observable<SwitchBranchResponse> {
    return this.http.post<SwitchBranchResponse>(`${environment.endpointUrl}switch-branch`, {
      branch_id: branchId,
    });
  }

  setBranch(branch: TopbarBranch): void {
    if (this.selectedBranchSubject.value !== branch.id) {
      this.selectedBranchSubject.next(branch.id);
    }
  }

  clearBranch(): void {
    if (this.selectedBranchSubject.value !== null) {
      this.selectedBranchSubject.next(null);
    }
  }

  computeStandardDensity(
    payload: ComputeStandardDensityRequest,
  ): Observable<ComputeStandardDensityResponse> {
    return this.http.post<ComputeStandardDensityResponse>(
      `${environment.endpointUrl}compute-standard-density`,
      payload,
    );
  }

  requestIndustryListRefresh(): void {
    this.industryListRefreshSubject.next();
  }

  setStation(station: TopbarStation): void {
    this.authService.setIndustryId(station.id);
    this.authService.setStationName(station.name);
    if (this.selectedIndustrySubject.value !== station.id) {
      this.selectedIndustrySubject.next(station.id);
    }
  }

  clearStation(): void {
    this.authService.setIndustryId(null);
    this.authService.setStationName('');
    if (this.selectedIndustrySubject.value !== null) {
      this.selectedIndustrySubject.next(null);
    }
  }

  sendForgotPasswordLink(email: string, resetUrl: string): Observable<unknown> {
    return from(this.performSendForgotPasswordLink(email, resetUrl)).pipe(
      catchError((error) => toApiError(error, 'Failed to send reset link')),
    );
  }

  private async performSendForgotPasswordLink(email: string, resetUrl: string): Promise<unknown> {
    const response = await firstValueFrom(
      this.http.post<{ status: boolean; message?: string }>(
        `${environment.endpointUrl}browser-auth/forgot`,
        { email: email.trim(), turnstile_token: '' },
      ),
    );

    if (!response) {
      throw new Error('Failed to send reset link: No response from server');
    }
    if (response.status === false) {
      throw new Error(response.message || 'Failed to send reset link');
    }
    return response;
  }

  logout(): void {
    this.manualProfileImage.set(undefined);
    this.clearAccessIndustryListCache();
    this.authService.logout();
  }
}
