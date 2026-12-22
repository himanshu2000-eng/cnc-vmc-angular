import { HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';

// --- API Error Utility ---
// Normalizes HTTP / thrown errors into a user-facing Error Observable.

export function toApiError(error: unknown, fallbackMessage: string): Observable<never> {
  if (error instanceof Error && !(error instanceof HttpErrorResponse)) {
    return throwError(() => error);
  }

  const httpError = error as HttpErrorResponse;
  const errorBody = httpError?.error as { message?: string; errors?: Record<string, string[] | string> } | null;

  let apiMessage = errorBody?.message;
  if (errorBody?.errors) {
    const firstKey = Object.keys(errorBody.errors)[0];
    if (firstKey) {
      const fieldError = errorBody.errors[firstKey];
      apiMessage = Array.isArray(fieldError) ? fieldError[0] : fieldError;
    }
  }

  apiMessage = apiMessage || httpError?.message || fallbackMessage;

  return throwError(() => new Error(apiMessage));
}

export function isApiSuccess(response: unknown): boolean {
  if (!response || typeof response !== 'object') return false;
  return (response as { status?: unknown }).status === true;
}

export function extractApiErrorMessage(error: unknown, fallbackMessage: string): string {
  if (error instanceof HttpErrorResponse) {
    const errorBody = error.error as { message?: string; errors?: Record<string, string[] | string> } | null;
    let apiMessage = errorBody?.message;
    if (errorBody?.errors) {
      const firstKey = Object.keys(errorBody.errors)[0];
      if (firstKey) {
        const fieldError = errorBody.errors[firstKey];
        apiMessage = Array.isArray(fieldError) ? fieldError[0] : fieldError;
      }
    }
    return apiMessage || error.message || fallbackMessage;
  }
  if (error instanceof Error) {
    return error.message || fallbackMessage;
  }
  return fallbackMessage;
}
