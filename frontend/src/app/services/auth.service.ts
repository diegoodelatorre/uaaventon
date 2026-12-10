import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  RegisterRequest,
  LoginRequest,
  AuthResponse,
  ProfileResponse,
  ProfileUpdateRequest,
  ProfileUpdateResponse,
  PhoneUpdateRequest,
  PhoneUpdateResponse,
  UserPayload,
  VerifyEmailRequest,
  ResendVerificationRequest
} from '../models/user.model';
import { ApiResponse } from '../models/api-response.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/auth`;
  private readonly TOKEN_KEY = 'uaaventon_token';

  private cachedIdentity: { first_name: string; last_name: string } | null = null;

  register(userData: RegisterRequest): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.apiUrl}/register`, userData);
  }

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, credentials).pipe(
      tap((response) => {
        if (response.token) {
          this.setToken(response.token);
        }
      })
    );
  }

  getProfile(): Observable<ProfileResponse> {
    return this.http.get<ProfileResponse>(`${this.apiUrl}/me`).pipe(
      tap((res) => {
        if (res.user) {
          this.cachedIdentity = {
            first_name: res.user.first_name,
            last_name: res.user.last_name
          };
        }
      })
    );
  }

  updateProfile(payload: ProfileUpdateRequest): Observable<ProfileUpdateResponse> {
    return this.http.patch<ProfileUpdateResponse>(`${this.apiUrl}/profile`, payload).pipe(
      tap((res) => {
        if (res.token) {
          this.setToken(res.token);
        }
        if (res.user) {
          this.cachedIdentity = {
            first_name: res.user.first_name,
            last_name: res.user.last_name
          };
        }
      })
    );
  }

  updatePhone(payload: PhoneUpdateRequest): Observable<PhoneUpdateResponse> {
    return this.http.patch<PhoneUpdateResponse>(`${this.apiUrl}/phone`, payload);
  }

  setToken(token: string): void {
    localStorage.setItem(this.TOKEN_KEY, token);
    const payload = this.decodePayload(token);
    if (payload?.first_name || payload?.last_name) {
      this.cachedIdentity = {
        first_name: payload.first_name ?? '',
        last_name: payload.last_name ?? ''
      };
    }
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  private decodePayload(token: string | null = this.getToken()): UserPayload | null {
    if (!token) return null;

    try {
      const base64Url = token.split('.')[1];
      if (!base64Url) return null;

      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const binary = atob(padded);
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      const json = new TextDecoder().decode(bytes);
      return JSON.parse(json) as UserPayload;
    } catch {
      return null;
    }
  }

  getUserId(): number | null {
    const payload = this.decodePayload();
    return typeof payload?.id === 'number' ? payload.id : null;
  }

  getFirstName(): string {
    const raw = this.cachedIdentity?.first_name || this.decodePayload()?.first_name || '';
    const trimmed = raw.trim();
    if (!trimmed) return '';
    return trimmed.split(/\s+/)[0] ?? trimmed;
  }

  getInitials(): string {
    const payload = this.decodePayload();
    const first = (this.cachedIdentity?.first_name || payload?.first_name || '').trim();
    const last = (this.cachedIdentity?.last_name || payload?.last_name || '').trim();

    if (first && last) {
      return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
    }
    if (first) {
      return first.slice(0, 2).toUpperCase();
    }
    return 'UA';
  }

  hasUserName(): boolean {
    return Boolean(this.getFirstName());
  }

  isAuthenticated(): boolean {
    const payload = this.decodePayload();
    if (!payload) return false;

    if (typeof payload.exp === 'number' && payload.exp * 1000 < Date.now()) {
      this.logout();
      return false;
    }
    return true;
  }

  isDriver(): boolean {
    return Boolean(this.decodePayload()?.is_driver);
  }

  logout(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    this.cachedIdentity = null;
  }

  verifyEmail(payload: VerifyEmailRequest): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.apiUrl}/verify-email`, payload);
  }

  resendVerification(payload: ResendVerificationRequest): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.apiUrl}/resend-verification`, payload);
  }
}