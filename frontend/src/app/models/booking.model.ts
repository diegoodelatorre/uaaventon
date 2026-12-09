import { Trip } from './trip.model';
import { ApiResponse } from './api-response.model';

export interface BookingRequest {
  trip_id: number;
}

export interface MyBooking {
  trip_id: number;
  user_id: number;
  request_status: 'pending' | 'accepted' | 'rejected' | 'canceled';
  created_at: string;
  trip: Trip;
}

export interface CancelResponse extends ApiResponse {
  penalty_applied: boolean;
}