import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { TripRequest, Trip } from '../models/trip.model';
import { ApiResponse } from '../models/api-response.model';
import { CancelResponse } from '../models/booking.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class TripService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/trips`;

  publishTrip(tripData: TripRequest): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.apiUrl, tripData);
  }

  searchTrips(origin?: string, destination?: string, date?: string): Observable<Trip[]> {
    let params = new HttpParams();

    if (origin?.trim()) {
      params = params.set('origin', origin.trim());
    }
    if (destination?.trim()) {
      params = params.set('destination', destination.trim());
    }
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      const [year, month, day] = date.trim().split('-').map(Number);
      const startOfDay = new Date(year, month - 1, day, 0, 0, 0, 0);
      const endOfDay = new Date(year, month - 1, day, 23, 59, 59, 999);
      params = params
        .set('dateFrom', startOfDay.toISOString())
        .set('dateTo', endOfDay.toISOString());
    }

    return this.http.get<Trip[]>(this.apiUrl, { params });
  }

  getTripById(id: number): Observable<Trip> {
    return this.http.get<Trip>(`${this.apiUrl}/${id}`);
  }

  getMyPublishedTrips(): Observable<Trip[]> {
    return this.http.get<Trip[]>(`${this.apiUrl}/my-trips`);
  }

  completeTrip(tripId: number): Observable<ApiResponse> {
    return this.http.patch<ApiResponse>(`${this.apiUrl}/${tripId}/complete`, {});
  }

  cancelTrip(tripId: number): Observable<CancelResponse> {
    return this.http.patch<CancelResponse>(`${this.apiUrl}/${tripId}/cancel`, {});
  }
}