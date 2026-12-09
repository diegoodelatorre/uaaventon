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
  is_driver: boolean;
  driver_rating: string;
  passenger_rating: string;
}

export interface ProfileResponse {
  user: UserProfile;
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