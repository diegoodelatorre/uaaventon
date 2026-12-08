import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { RatingRequest, RatingResponse, GivenRating } from '../models/rating.model';

@Injectable({
  providedIn: 'root'
})
export class RatingService {
  private readonly http = inject(HttpClient);

  rateDriver(tripId: number, payload: RatingRequest): Observable<RatingResponse> {
    return this.http.post<RatingResponse>(`${environment.apiUrl}/trips/${tripId}/rate`, payload);
  }

  getMyGivenRatings(): Observable<GivenRating[]> {
    return this.http.get<GivenRating[]>(`${environment.apiUrl}/ratings/my-given`);
  }
}
