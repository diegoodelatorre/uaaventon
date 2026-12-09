import { Component, OnInit, inject } from '@angular/core';
import {
  NonNullableFormBuilder,
  FormControl,
  Validators,
  ReactiveFormsModule,
  AbstractControl,
  ValidationErrors
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { TripService } from '../../services/trip.service';
import { TripRequest } from '../../models/trip.model';
import { ApiResponse } from '../../models/api-response.model';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { MapDestinationPickerComponent } from '../../shared/map-destination-picker/map-destination-picker.component';
import { DestinationSelection } from '../../models/google-maps.types';

@Component({
  selector: 'app-publish-trip',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, NavbarComponent, MapDestinationPickerComponent],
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
  mapResetCounter = 0;

  tripForm = this.fb.group({
    origin_point: ['', Validators.required],
    destination_point: ['', Validators.required],
    destination_lat: new FormControl<number | null>(null),
    destination_lng: new FormControl<number | null>(null),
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

  onDestinationSelected(selection: DestinationSelection): void {
    this.tripForm.patchValue({
      destination_point: selection.address,
      destination_lat: selection.lat,
      destination_lng: selection.lng
    });
  }

  onDestinationCleared(): void {
    this.tripForm.patchValue({
      destination_lat: null,
      destination_lng: null
    });
  }

  onSubmit(): void {
    if (this.isSubmitting) return;

    if (this.tripForm.valid) {
      this.isSubmitting = true;
      this.errorMessage = '';
      this.successMessage = '';

      const raw = this.tripForm.getRawValue();
      const payload: TripRequest = {
        origin_point: raw.origin_point,
        destination_point: raw.destination_point,
        total_seats: raw.total_seats,
        price_per_seat: raw.price_per_seat,
        departure_datetime: new Date(raw.departure_datetime).toISOString(),
        ...(raw.destination_lat !== null && raw.destination_lng !== null
          ? {
              destination_lat: raw.destination_lat,
              destination_lng: raw.destination_lng
            }
          : {})
      };

      this.tripService.publishTrip(payload).subscribe({
        next: (res: ApiResponse) => {
          this.isSubmitting = false;
          this.successMessage = res.message || 'Tu viaje ha sido publicado';
          this.errorMessage = '';
          this.minDateTime = this.getLocalDateTimeString();
          this.tripForm.reset({
            total_seats: 3,
            price_per_seat: 35,
            destination_lat: null,
            destination_lng: null
          });
          this.mapResetCounter++;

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