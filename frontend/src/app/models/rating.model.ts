import { ApiResponse } from './api-response.model';

export interface RatingRequest {
  score: number;
}

export interface PassengerRatingRequest {
  passenger_id: number;
  score: number;
}

export interface RatingResponse extends ApiResponse {
  driver_rating: string;
}

export interface PassengerRatingResponse extends ApiResponse {
  passenger_rating: string;
}

export interface GivenRating {
  trip_id: number;
  rated_user_id?: number;
  score: number;
}