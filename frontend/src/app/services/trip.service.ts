import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { TripRequest, Trip } from '../models/trip.model';
import { ApiResponse } from '../models/api-response.model';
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

  searchTrips(origin?: string, destination?: string): Observable<Trip[]> {
    let params = new HttpParams();
    if (origin) {
      params = params.set('origin', origin);
    }
    if (destination) {
      params = params.set('destination', destination);
    }
    return this.http.get<Trip[]>(this.apiUrl, { params });
  }

  getTripById(id: number): Observable<Trip> {
    return this.http.get<Trip>(`${this.apiUrl}/${id}`);
  }
}