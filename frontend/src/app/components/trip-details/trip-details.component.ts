import { Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { TripService } from '../../services/trip.service';
import { BookingService } from '../../services/booking.service';
import { Trip } from '../../models/trip.model';
import { ApiResponse } from '../../models/api-response.model';

@Component({
  selector: 'app-trip-details',
  standalone: true,
  imports: [DatePipe, RouterLink, NavbarComponent],
  templateUrl: './trip-details.component.html'
})
export class TripDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly tripService = inject(TripService);
  private readonly bookingService = inject(BookingService);

  trip: Trip | null = null;
  isLoading = true;
  loadError = '';

  showConfirmModal = false;
  isSubmitting = false;
  isBooked = false;
  successMessage = '';
  errorMessage = '';

  ngOnInit(): void {
    const rawId = this.route.snapshot.paramMap.get('id');
    const tripId = Number(rawId);

    if (!rawId || Number.isNaN(tripId) || !Number.isInteger(tripId) || tripId <= 0) {
      this.isLoading = false;
      this.loadError = 'ID de viaje inválido.';
      return;
    }

    this.loadTrip(tripId);
  }

  private loadTrip(id: number): void {
    this.isLoading = true;
    this.loadError = '';

    this.tripService.getTripById(id).subscribe({
      next: (trip: Trip) => {
        this.trip = trip;
        this.isLoading = false;
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading = false;
        this.loadError = err.error?.message || 'No se pudo cargar la información del viaje.';
      }
    });
  }

  get isFull(): boolean {
    return this.trip ? this.trip.available_seats <= 0 : false;
  }

  get canBook(): boolean {
    return Boolean(
      this.trip &&
      this.trip.status === 'scheduled' &&
      this.trip.available_seats > 0 &&
      !this.isBooked &&
      !this.isSubmitting
    );
  }

  get driverInitials(): string {
    if (!this.trip?.driver) return 'UA';
    const first = this.trip.driver.first_name.charAt(0) || '';
    const last = this.trip.driver.last_name.charAt(0) || '';
    return `${first}${last}`.toUpperCase();
  }

  openConfirmModal(): void {
    if (!this.canBook) return;
    this.errorMessage = '';
    this.showConfirmModal = true;
  }

  closeConfirmModal(): void {
    if (this.isSubmitting) return;
    this.showConfirmModal = false;
  }

  confirmBooking(): void {
    if (!this.trip || this.isSubmitting) return;

    this.isSubmitting = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.bookingService.bookSeat({ trip_id: this.trip.id }).subscribe({
      next: (res: ApiResponse) => {
        this.isSubmitting = false;
        this.showConfirmModal = false;
        this.isBooked = true;
        this.successMessage = res.message || 'Asiento reservado exitosamente';

        if (this.trip) {
          this.trip = {
            ...this.trip,
            available_seats: Math.max(0, this.trip.available_seats - 1)
          };
        }
      },
      error: (err: HttpErrorResponse) => {
        this.isSubmitting = false;
        this.showConfirmModal = false;
        this.errorMessage = err.error?.message || 'Ocurrió un error al reservar tu asiento.';
      }
    });
  }
}