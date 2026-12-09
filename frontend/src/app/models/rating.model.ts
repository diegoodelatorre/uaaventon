import { ApiResponse } from './api-response.model';

export interface RatingRequest {
  score: number;
}

export interface RatingResponse extends ApiResponse {
  driver_rating: string;
}

export interface GivenRating {
  trip_id: number;
  score: number;
}