import { Component, OnInit, inject } from '@angular/core';
import { DatePipe, CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { TripService } from '../../services/trip.service';
import { Trip, TripPassengerItem } from '../../models/trip.model';
import { ApiResponse } from '../../models/api-response.model';
import { CancelResponse } from '../../models/booking.model';

type TripAction = 'complete' | 'cancel';
type TripStatusFilter = 'all' | 'scheduled' | 'in_progress' | 'completed' | 'canceled';

@Component({
  selector: 'app-my-published-trips-list',
  standalone: true,
  imports: [DatePipe, CurrencyPipe, RouterLink],
  templateUrl: './my-published-trips-list.component.html',
  styleUrl: './my-published-trips-list.component.css'
})
export class MyPublishedTripsListComponent implements OnInit {
  private readonly tripService = inject(TripService);

  private readonly TWENTY_MINUTES_MS = 20 * 60 * 1000;
  private readonly TWO_HOURS_MS = 2 * 60 * 60 * 1000;

  readonly statusFilters: { value: TripStatusFilter; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'scheduled', label: 'Programados' },
    { value: 'in_progress', label: 'En curso' },
    { value: 'completed', label: 'Finalizados' },
    { value: 'canceled', label: 'Cancelados' }
  ];

  activeStatus: TripStatusFilter = 'all';

  trips: Trip[] = [];
  isLoading = true;
  errorMessage = '';

  feedbackMessage = '';
  feedbackIsWarning = false;

  selectedTrip: Trip | null = null;
  pendingAction: TripAction | null = null;
  isProcessing = false;

  ngOnInit(): void {
    this.loadTrips();
  }

  get filteredTrips(): Trip[] {
    if (this.activeStatus === 'all') {
      return this.trips;
    }
    return this.trips.filter((trip) => trip.status === this.activeStatus);
  }

  get activeStatusLabel(): string {
    return (
      this.statusFilters.find((item) => item.value === this.activeStatus)?.label ??
      'Todos'
    );
  }

  setStatusFilter(status: TripStatusFilter): void {
    this.activeStatus = status;
  }

  getStatusCount(status: TripStatusFilter): number {
    if (status === 'all') {
      return this.trips.length;
    }
    return this.trips.filter((trip) => trip.status === status).length;
  }

  loadTrips(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.tripService.getMyPublishedTrips().subscribe({
      next: (data: Trip[]) => {
        this.trips = data;
        this.isLoading = false;
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage = err.error?.message || 'No se pudieron cargar tus viajes publicados.';
        this.trips = [];
        this.isLoading = false;
      }
    });
  }

  canCompleteTrip(trip: Trip): boolean {
    const isActive = trip.status === 'scheduled' || trip.status === 'in_progress';
    return isActive && Date.now() >= new Date(trip.departure_datetime).getTime() + this.TWENTY_MINUTES_MS;
  }

  canCancelTrip(trip: Trip): boolean {
    return trip.status === 'scheduled';
  }

  isWithinPenaltyWindow(trip: Trip): boolean {
    return new Date(trip.departure_datetime).getTime() - Date.now() < this.TWO_HOURS_MS;
  }

  occupiedSeats(trip: Trip): number {
    return trip.total_seats - trip.available_seats;
  }

  getWhatsappUrl(trip: Trip, item: TripPassengerItem): string {
    const phoneNumber = item.passenger.phone_number;
    if (!phoneNumber) return '';

    const cleanPhone = phoneNumber.replace(/\D/g, '');
    const text = encodeURIComponent(
      `Hola ${item.passenger.first_name}, soy estudiante de la UAA respecto al viaje de ${trip.origin_point} a ${trip.destination_point}.`
    );
    return `https://wa.me/52${cleanPhone}?text=${text}`;
  }

  openActionModal(trip: Trip, action: TripAction): void {
    if (action === 'complete' && !this.canCompleteTrip(trip)) return;
    if (action === 'cancel' && !this.canCancelTrip(trip)) return;

    this.feedbackMessage = '';
    this.errorMessage = '';
    this.selectedTrip = trip;
    this.pendingAction = action;
  }

  closeActionModal(): void {
    if (this.isProcessing) return;
    this.selectedTrip = null;
    this.pendingAction = null;
  }

  confirmAction(): void {
    if (!this.selectedTrip || !this.pendingAction || this.isProcessing) return;

    const tripId = this.selectedTrip.id;
    this.isProcessing = true;
    this.errorMessage = '';
    this.feedbackMessage = '';

    if (this.pendingAction === 'complete') {
      this.tripService.completeTrip(tripId).subscribe({
        next: (res: ApiResponse) => this.handleSuccess(res.message || 'Viaje finalizado exitosamente', false),
        error: (err: HttpErrorResponse) => this.handleError(err, 'Error al finalizar el viaje.')
      });
    } else {
      this.tripService.cancelTrip(tripId).subscribe({
        next: (res: CancelResponse) =>
          this.handleSuccess(res.message || 'Viaje cancelado exitosamente', Boolean(res.penalty_applied)),
        error: (err: HttpErrorResponse) => this.handleError(err, 'Error al cancelar el viaje.')
      });
    }
  }

  private handleSuccess(message: string, isWarning: boolean): void {
    this.isProcessing = false;
    this.selectedTrip = null;
    this.pendingAction = null;
    this.feedbackMessage = message;
    this.feedbackIsWarning = isWarning;
    this.loadTrips();
  }

  private handleError(err: HttpErrorResponse, fallback: string): void {
    this.isProcessing = false;
    this.selectedTrip = null;
    this.pendingAction = null;
    this.errorMessage = err.error?.message || fallback;
  }
}
