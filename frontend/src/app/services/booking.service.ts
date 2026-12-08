import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { BookingRequest, MyBooking, CancelResponse } from '../models/booking.model';
import { ApiResponse } from '../models/api-response.model';

@Injectable({
  providedIn: 'root'
})
export class BookingService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/bookings`;

  bookSeat(payload: BookingRequest): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.apiUrl, payload);
  }

  getMyBookings(): Observable<MyBooking[]> {
    return this.http.get<MyBooking[]>(`${this.apiUrl}/my-bookings`);
  }

  cancelBooking(tripId: number): Observable<CancelResponse> {
    return this.http.delete<CancelResponse>(`${this.apiUrl}/${tripId}`);
  }
}