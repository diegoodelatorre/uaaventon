import { Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { TripService } from '../../services/trip.service';
import { BookingService } from '../../services/booking.service';
import { Trip } from '../../models/trip.model';
import { ApiResponse } from '../../models/api-response.model';
import { TripMapViewerComponent } from '../../shared/trip-map-viewer/trip-map-viewer.component';

@Component({
  selector: 'app-trip-details',
  standalone: true,
  imports: [DatePipe, RouterLink, NavbarComponent, TripMapViewerComponent],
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

  private loadTrip(id: number, showLoader = true): void {
    if (showLoader) {
      this.isLoading = true;
    }
    this.loadError = '';

    this.tripService.getTripById(id).subscribe({
      next: (trip: Trip) => {
        this.trip = trip;
        this.isBooked = Boolean(trip.is_booked);
        this.isLoading = false;
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading = false;
        this.loadError = err.error?.message || 'No se pudo cargar la información del viaje.';
      }
    });
  }

  get isOwner(): boolean {
    return Boolean(this.trip?.is_owner);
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
      !this.isOwner &&
      !this.isSubmitting
    );
  }

  get driverInitials(): string {
    if (!this.trip?.driver) return 'UA';
    const first = this.trip.driver.first_name.charAt(0) || '';
    const last = this.trip.driver.last_name.charAt(0) || '';
    return `${first}${last}`.toUpperCase();
  }

  get whatsappUrl(): string {
    const phoneNumber = this.trip?.driver?.phone_number;
    if (!this.trip || !this.trip.driver || !phoneNumber) return '';

    const cleanPhone = phoneNumber.replace(/\D/g, '');
    const text = encodeURIComponent(
      `Hola ${this.trip.driver.first_name}, soy estudiante de UAAventón respecto al viaje de ${this.trip.origin_point} a ${this.trip.destination_point}.`
    );
    return `https://wa.me/52${cleanPhone}?text=${text}`;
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

    const tripId = this.trip.id;
    this.isSubmitting = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.bookingService.bookSeat({ trip_id: tripId }).subscribe({
      next: (res: ApiResponse) => {
        this.isSubmitting = false;
        this.showConfirmModal = false;
        this.isBooked = true;
        this.successMessage = res.message || 'Asiento reservado exitosamente';
        this.loadTrip(tripId, false);
      },
      error: (err: HttpErrorResponse) => {
        this.isSubmitting = false;
        this.showConfirmModal = false;
        this.errorMessage = err.error?.message || 'Ocurrió un error al reservar tu asiento.';
      }
    });
  }

  get destinationCoords(): { lat: number; lng: number } | null {
    if (
      !this.trip ||
      this.trip.destination_lat === null ||
      this.trip.destination_lat === undefined ||
      this.trip.destination_lng === null ||
      this.trip.destination_lng === undefined
    ) {
      return null;
    }

    const lat = Number(this.trip.destination_lat);
    const lng = Number(this.trip.destination_lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return null;
    }

    return { lat, lng };
  }
}