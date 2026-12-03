import { Component, OnInit, inject } from '@angular/core';
import { NonNullableFormBuilder, Validators, ReactiveFormsModule, AbstractControl, ValidationErrors } from '@angular/forms';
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
export class PublishTripComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly tripService = inject(TripService);
  private readonly router = inject(Router);

  successMessage = '';
  errorMessage = '';
  isSubmitting = false;
  minDateTime = '';

  tripForm = this.fb.group({
    origin_point: ['', Validators.required],
    destination_point: ['', Validators.required],
    total_seats: [3, [Validators.required, Validators.min(1), Validators.max(8)]],
    price_per_seat: [35, [Validators.required, Validators.min(0)]],
    departure_datetime: ['', [Validators.required, this.futureDateValidator]]
  });

  ngOnInit(): void {
    this.minDateTime = this.getLocalDateTimeString();
  }

  private getLocalDateTimeString(): string {
    const now = new Date();
    const tzOffsetMs = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - tzOffsetMs).toISOString().slice(0, 16);
  }

  futureDateValidator(control: AbstractControl): ValidationErrors | null {
    const value = control.value as string;
    if (!value) return null;

    const selectedTime = new Date(value).getTime();
    if (Number.isNaN(selectedTime) || selectedTime <= Date.now()) {
      return { pastDate: true };
    }
    return null;
  }

  onSubmit(): void {
    if (this.isSubmitting) return;

    if (this.tripForm.valid) {
      this.isSubmitting = true;
      this.errorMessage = '';
      this.successMessage = '';

      const raw = this.tripForm.getRawValue();
      const payload: TripRequest = {
        ...raw,
        departure_datetime: new Date(raw.departure_datetime).toISOString()
      };

      this.tripService.publishTrip(payload).subscribe({
        next: (res: ApiResponse) => {
          this.isSubmitting = false;
          this.successMessage = res.message || 'Tu viaje ha sido publicado';
          this.errorMessage = '';
          this.minDateTime = this.getLocalDateTimeString();
          this.tripForm.reset({ total_seats: 3, price_per_seat: 35 });

          setTimeout(() => {
            this.router.navigate(['/dashboard']);
          }, 1500);
        },
        error: (err: HttpErrorResponse) => {
          this.isSubmitting = false;
          this.errorMessage = err.error?.message || 'Error al publicar el viaje.';
          this.successMessage = '';
        }
      });
    } else {
      this.tripForm.markAllAsTouched();
    }
  }
}