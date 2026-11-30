import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { TripService } from '../../services/trip.service';
import { TripRequest } from '../../models/trip.model';
import { ApiResponse } from '../../models/api-response.model';
import { NavbarComponent } from '../../shared/navbar/navbar.component';

@Component({
  selector: 'app-publish-trip',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, NavbarComponent],
  templateUrl: './publish-trip.component.html'
})
export class PublishTripComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly tripService = inject(TripService);
  private readonly router = inject(Router);

  successMessage = '';
  errorMessage = '';

  tripForm = this.fb.group({
    origin_point: ['', Validators.required],
    destination_point: ['', Validators.required],
    total_seats: [3, [Validators.required, Validators.min(1), Validators.max(8)]],
    price_per_seat: [35, [Validators.required, Validators.min(0)]],
    departure_datetime: ['', Validators.required]
  });

  onSubmit(): void {
    if (this.tripForm.valid) {
      const payload: TripRequest = this.tripForm.getRawValue();
      this.tripService.publishTrip(payload).subscribe({
        next: (res: ApiResponse) => {
          this.successMessage = res.message || 'Tu viaje ha sido publicado';
          this.errorMessage = '';
          this.tripForm.reset({ total_seats: 3, price_per_seat: 35 });

          setTimeout(() => {
            this.router.navigate(['/dashboard']);
          }, 1500);
        },
        error: (err: HttpErrorResponse) => {
          this.errorMessage = err.error?.message || 'Error al publicar el viaje.';
          this.successMessage = '';
        }
      });
    } else {
      this.tripForm.markAllAsTouched();
    }
  }
}