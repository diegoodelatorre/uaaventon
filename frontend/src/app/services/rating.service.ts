import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  RatingRequest,
  RatingResponse,
  PassengerRatingRequest,
  PassengerRatingResponse,
  GivenRating
} from '../models/rating.model';

@Injectable({
  providedIn: 'root'
})
export class RatingService {
  private readonly http = inject(HttpClient);

  rateDriver(tripId: number, payload: RatingRequest): Observable<RatingResponse> {
    return this.http.post<RatingResponse>(
      `${environment.apiUrl}/trips/${tripId}/rate`,
      payload
    );
  }

  ratePassenger(
    tripId: number,
    payload: PassengerRatingRequest
  ): Observable<PassengerRatingResponse> {
    return this.http.post<PassengerRatingResponse>(
      `${environment.apiUrl}/trips/${tripId}/rate-passenger`,
      payload
    );
  }

  getMyGivenRatings(): Observable<GivenRating[]> {
    return this.http.get<GivenRating[]>(`${environment.apiUrl}/ratings/my-given`);
  }
}
