import { Component, OnInit, inject } from '@angular/core';
import { DatePipe, CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { BookingService } from '../../services/booking.service';
import { MyBooking, CancelResponse } from '../../models/booking.model';
import { RatingService } from '../../services/rating.service';
import { GivenRating } from '../../models/rating.model';
import { StarRatingComponent } from '../../shared/star-rating/star-rating.component';

type BookingStatusFilter = 'all' | 'scheduled' | 'in_progress' | 'completed' | 'canceled';

@Component({
  selector: 'app-my-bookings-list',
  standalone: true,
  imports: [DatePipe, CurrencyPipe, RouterLink, StarRatingComponent],
  templateUrl: './my-bookings-list.component.html',
  styleUrl: './my-bookings-list.component.css'
})
export class MyBookingsListComponent implements OnInit {
  private readonly bookingService = inject(BookingService);
  private readonly ratingService = inject(RatingService);

  readonly statusFilters: { value: BookingStatusFilter; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'scheduled', label: 'Programados' },
    { value: 'in_progress', label: 'En curso' },
    { value: 'completed', label: 'Finalizados' },
    { value: 'canceled', label: 'Cancelados' }
  ];

  activeStatus: BookingStatusFilter = 'all';

  bookings: MyBooking[] = [];
  isLoading = true;
  errorMessage = '';

  feedbackMessage = '';
  feedbackIsWarning = false;

  ratedTripsMap: Partial<Record<number, number>> = {};
  bookingToCancel: MyBooking | null = null;
  isCanceling = false;

  ngOnInit(): void {
    this.loadBookings();
    this.loadGivenRatings();
  }

  get filteredBookings(): MyBooking[] {
    if (this.activeStatus === 'all') {
      return this.bookings;
    }
    return this.bookings.filter(
      (booking) => this.getEffectiveStatus(booking) === this.activeStatus
    );
  }

  get activeStatusLabel(): string {
    return (
      this.statusFilters.find((item) => item.value === this.activeStatus)?.label ??
      'Todos'
    );
  }

  setStatusFilter(status: BookingStatusFilter): void {
    this.activeStatus = status;
  }

  getStatusCount(status: BookingStatusFilter): number {
    if (status === 'all') {
      return this.bookings.length;
    }
    return this.bookings.filter(
      (booking) => this.getEffectiveStatus(booking) === status
    ).length;
  }

  private getEffectiveStatus(
    booking: MyBooking
  ): 'scheduled' | 'in_progress' | 'completed' | 'canceled' {
    if (booking.request_status === 'canceled') {
      return 'canceled';
    }
    return booking.trip.status;
  }

  loadGivenRatings(): void {
    this.ratingService.getMyGivenRatings().subscribe({
      next: (ratings: GivenRating[]) => {
        const map: Partial<Record<number, number>> = {};
        for (const rating of ratings) {
          map[rating.trip_id] = rating.score;
        }
        this.ratedTripsMap = map;
      },
      error: () => {
        this.ratedTripsMap = {};
      }
    });
  }

  onTripRated(event: { tripId: number; score: number }): void {
    this.ratedTripsMap = { ...this.ratedTripsMap, [event.tripId]: event.score };
  }

  loadBookings(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.bookingService.getMyBookings().subscribe({
      next: (data: MyBooking[]) => {
        this.bookings = data;
        this.isLoading = false;
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage = err.error?.message || 'No se pudieron cargar tus reservas.';
        this.bookings = [];
        this.isLoading = false;
      }
    });
  }

  canCancel(booking: MyBooking): boolean {
    if (booking.request_status !== 'accepted') return false;
    if (booking.trip.status !== 'scheduled') return false;
    return new Date(booking.trip.departure_datetime).getTime() > Date.now();
  }

  isWithinPenaltyWindow(booking: MyBooking): boolean {
    const msUntilDeparture = new Date(booking.trip.departure_datetime).getTime() - Date.now();
    return msUntilDeparture < 2 * 60 * 60 * 1000;
  }

  getWhatsappUrl(booking: MyBooking): string {
    const driver = booking.trip.driver;
    const phoneNumber = driver?.phone_number;
    if (!driver || !phoneNumber) return '';

    const cleanPhone = phoneNumber.replace(/\D/g, '');
    const text = encodeURIComponent(
      `Hola ${driver.first_name}, soy estudiante de la UAA respecto al viaje de ${booking.trip.origin_point} a ${booking.trip.destination_point}.`
    );
    return `https://wa.me/52${cleanPhone}?text=${text}`;
  }

  openCancelModal(booking: MyBooking): void {
    if (!this.canCancel(booking)) return;
    this.feedbackMessage = '';
    this.errorMessage = '';
    this.bookingToCancel = booking;
  }

  closeCancelModal(): void {
    if (this.isCanceling) return;
    this.bookingToCancel = null;
  }

  confirmCancelBooking(): void {
    if (!this.bookingToCancel || this.isCanceling) return;

    const tripId = this.bookingToCancel.trip_id;
    this.isCanceling = true;
    this.errorMessage = '';
    this.feedbackMessage = '';

    this.bookingService.cancelBooking(tripId).subscribe({
      next: (res: CancelResponse) => {
        this.isCanceling = false;
        this.bookingToCancel = null;
        this.feedbackMessage = res.message || 'Reserva cancelada exitosamente';
        this.feedbackIsWarning = Boolean(res.penalty_applied);
        this.loadBookings();
      },
      error: (err: HttpErrorResponse) => {
        this.isCanceling = false;
        this.bookingToCancel = null;
        this.errorMessage = err.error?.message || 'Error al cancelar la reserva.';
      }
    });
  }
}