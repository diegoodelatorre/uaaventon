import { ApiResponse } from './api-response.model';

export interface RegisterRequest {
  first_name: string;
  last_name: string;
  uaa_email: string;
  phone_number: string;
  password: string;
}

export interface LoginRequest {
  uaa_email: string;
  password: string;
}

export interface UserPayload {
  id: number;
  uaa_email: string;
  is_driver: boolean;
  first_name?: string;
  last_name?: string;
  exp?: number;
}

export interface AuthResponse extends ApiResponse {
  token?: string;
  user?: UserPayload;
}

export interface UserProfile {
  id: number;
  first_name: string;
  last_name: string;
  uaa_email: string;
  phone_number: string | null;
  license_number?: string | null;
  is_driver: boolean;
  is_verified?: boolean;
  driver_rating: string;
  passenger_rating: string;
  created_at?: string;
}

export interface UserStats {
  trips_as_driver: number;
  completed_trips_as_driver: number;
  trips_as_passenger: number;
  completed_trips_as_passenger: number;
  vehicles_count: number;
}

export interface ProfileResponse {
  user: UserProfile;
  stats?: UserStats;
}

export interface ProfileUpdateRequest {
  first_name: string;
  last_name: string;
  phone_number: string;
  license_number?: string;
}

export interface ProfileUpdateResponse extends ApiResponse {
  user: UserProfile;
  token?: string;
}

export interface PhoneUpdateRequest {
  phone_number: string;
}

export interface PhoneUpdateResponse extends ApiResponse {
  phone_number: string;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface ResendVerificationRequest {
  uaa_email: string;
}