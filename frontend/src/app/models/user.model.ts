import { ApiResponse } from './api-response.model';

export interface RegisterRequest {
  first_name: string;
  last_name: string;
  uaa_email: string;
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