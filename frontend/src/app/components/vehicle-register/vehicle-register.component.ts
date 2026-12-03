import { Component, OnInit, inject } from '@angular/core';
import { NonNullableFormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { VehicleService } from '../../services/vehicle.service';
import { VehicleRequest, Vehicle } from '../../models/vehicle.model';
import { AuthResponse } from '../../models/user.model';
import { NavbarComponent } from '../../shared/navbar/navbar.component';

@Component({
  selector: 'app-vehicle-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, NavbarComponent],
  templateUrl: './vehicle-register.component.html'
})
export class VehicleRegisterComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly vehicleService = inject(VehicleService);

  vehicles: Vehicle[] = [];
  isLoadingVehicles = true;
  isSubmitting = false;
  successMessage = '';
  errorMessage = '';

  vehicleForm = this.fb.group({
    make: ['', Validators.required],
    model: ['', Validators.required],
    year: [new Date().getFullYear(), [Validators.required, Validators.min(1990), Validators.max(new Date().getFullYear() + 1)]],
    color: ['', Validators.required],
    license_plate: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9-]{5,10}$/)]],
    license_number: ['', Validators.required],
    terms_accepted: [false, Validators.requiredTrue]
  });

  ngOnInit(): void {
    this.loadVehicles();
  }

  private loadVehicles(): void {
    this.isLoadingVehicles = true;
    this.vehicleService.getMyVehicles().subscribe({
      next: (list: Vehicle[]) => {
        this.vehicles = list;
        this.isLoadingVehicles = false;
      },
      error: () => {
        this.vehicles = [];
        this.isLoadingVehicles = false;
      }
    });
  }

  onSubmit(): void {
    if (this.isSubmitting) return;

    if (this.vehicleForm.valid) {
      this.isSubmitting = true;
      this.errorMessage = '';
      this.successMessage = '';

      const payload: VehicleRequest = this.vehicleForm.getRawValue();
      this.vehicleService.registerVehicle(payload).subscribe({
        next: (res: AuthResponse) => {
          this.isSubmitting = false;
          this.successMessage = res.message || 'Tu vehículo ha sido registrado.';
          this.errorMessage = '';
          this.vehicleForm.reset({ year: new Date().getFullYear(), terms_accepted: false });
          this.loadVehicles();
        },
        error: (err: HttpErrorResponse) => {
          this.isSubmitting = false;
          this.errorMessage = err.error?.message || 'Error al registrar vehículo.';
          this.successMessage = '';
        }
      });
    } else {
      this.vehicleForm.markAllAsTouched();
    }
  }
}