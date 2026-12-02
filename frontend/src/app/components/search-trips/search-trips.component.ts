import { Component, OnInit, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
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

  trips: Trip[] = [];
  isLoading = false;
  errorMessage = '';
  hasSearched = false;

  searchForm = this.fb.group({
    origin: [''],
    destination: ['']
  });

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const origin = params['origin'] || '';
      const destination = params['destination'] || '';
      
      if (origin || destination) {
        this.searchForm.patchValue({ origin, destination });
      }
      this.fetchTrips(origin, destination);
    });
  }

  onSearch(): void {
    const { origin, destination } = this.searchForm.getRawValue();
    this.fetchTrips(origin, destination);
  }

  onClear(): void {
    this.searchForm.reset({ origin: '', destination: '' });
    this.fetchTrips('', '');
  }

  private fetchTrips(origin: string, destination: string): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.hasSearched = true;

    this.tripService.searchTrips(origin, destination).subscribe({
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