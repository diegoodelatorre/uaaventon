import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { VehicleRequest } from '../models/vehicle.model';
import { AuthResponse } from '../models/user.model';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class VehicleService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly apiUrl = `${environment.apiUrl}/vehicles`;

  registerVehicle(vehicleData: VehicleRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(this.apiUrl, vehicleData).pipe(
      tap((response) => {
        if (response.token) {
          this.authService.setToken(response.token);
        }
      })
    );
  }
}