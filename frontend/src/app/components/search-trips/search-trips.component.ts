import { Component, OnInit, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DatePipe, CurrencyPipe } from '@angular/common';
import { TripService } from '../../services/trip.service';
import { Trip } from '../../models/trip.model';
import { NavbarComponent } from '../../shared/navbar/navbar.component';

@Component({
  selector: 'app-search-trips',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    DatePipe,
    CurrencyPipe,
    NavbarComponent
  ],
  templateUrl: './search-trips.component.html'
})
export class SearchTripsComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly tripService = inject(TripService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  trips: Trip[] = [];
  isLoading = false;
  errorMessage = '';
  hasSearched = false;
  minDate = '';

  searchForm = this.fb.group({
    origin: [''],
    destination: [''],
    date: ['']
  });

  ngOnInit(): void {
    this.minDate = this.getLocalDateString();

    this.route.queryParams.subscribe((params) => {
      const origin = typeof params['origin'] === 'string' ? params['origin'] : '';
      const destination = typeof params['destination'] === 'string' ? params['destination'] : '';
      const date = typeof params['date'] === 'string' ? params['date'] : '';

      this.searchForm.patchValue({ origin, destination, date }, { emitEvent: false });
      this.fetchTrips(origin, destination, date);
    });
  }

  private getLocalDateString(): string {
    const now = new Date();
    const tzOffsetMs = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - tzOffsetMs).toISOString().slice(0, 10);
  }

  onSearch(): void {
    const { origin, destination, date } = this.searchForm.getRawValue();
    this.applyQueryParams(origin.trim(), destination.trim(), date.trim());
  }

  onClear(): void {
    this.searchForm.reset({ origin: '', destination: '', date: '' });
    this.applyQueryParams('', '', '');
  }

  private applyQueryParams(origin: string, destination: string, date: string): void {
    const current = this.route.snapshot.queryParams;
    const sameOrigin = (current['origin'] || '') === origin;
    const sameDestination = (current['destination'] || '') === destination;
    const sameDate = (current['date'] || '') === date;

    if (sameOrigin && sameDestination && sameDate) {
      this.fetchTrips(origin, destination, date);
      return;
    }

    const queryParams: Record<string, string> = {};
    if (origin) queryParams['origin'] = origin;
    if (destination) queryParams['destination'] = destination;
    if (date) queryParams['date'] = date;

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams
    });
  }

  private fetchTrips(origin: string, destination: string, date: string): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.hasSearched = true;

    this.tripService.searchTrips(origin, destination, date).subscribe({
      next: (res: Trip[]) => {
        this.trips = res;
        this.isLoading = false;
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage = err.error?.message || 'Ocurrió un error al buscar los viajes.';
        this.trips = [];
        this.isLoading = false;
      }
    });
  }
}