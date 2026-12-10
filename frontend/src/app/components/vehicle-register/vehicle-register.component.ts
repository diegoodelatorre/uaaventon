import { Component, OnInit, inject } from '@angular/core';
import { NonNullableFormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { VehicleService } from '../../services/vehicle.service';
import { AuthService } from '../../services/auth.service';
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
  private readonly authService = inject(AuthService);

  vehicles: Vehicle[] = [];
  isLoadingVehicles = true;
  isSubmitting = false;
  successMessage = '';
  errorMessage = '';

  vehicleForm = this.fb.group({
    make: ['', Validators.required],
    model: ['', Validators.required],
    year: [
      new Date().getFullYear(),
      [Validators.required, Validators.min(1990), Validators.max(new Date().getFullYear() + 1)]
    ],
    color: ['', Validators.required],
    license_plate: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9-]{5,10}$/)]],
    license_number: [''],
    terms_accepted: [false, Validators.requiredTrue]
  });

  get requiresLicense(): boolean {
    return !this.authService.isDriver() && this.vehicles.length === 0;
  }

  ngOnInit(): void {
    this.syncLicenseValidation();
    this.loadVehicles();
  }

  private syncLicenseValidation(): void {
    const licenseCtrl = this.vehicleForm.controls.license_number;
    if (this.requiresLicense) {
      licenseCtrl.setValidators([Validators.required]);
    } else {
      licenseCtrl.clearValidators();
      licenseCtrl.setValue('');
    }
    licenseCtrl.updateValueAndValidity();
  }

  private loadVehicles(): void {
    this.isLoadingVehicles = true;
    this.vehicleService.getMyVehicles().subscribe({
      next: (list: Vehicle[]) => {
        this.vehicles = list;
        this.isLoadingVehicles = false;
        this.syncLicenseValidation();
      },
      error: () => {
        this.vehicles = [];
        this.isLoadingVehicles = false;
        this.syncLicenseValidation();
      }
    });
  }

  onSubmit(): void {
    if (this.isSubmitting) return;

    if (this.vehicleForm.valid) {
      this.isSubmitting = true;
      this.errorMessage = '';
      this.successMessage = '';

      const raw = this.vehicleForm.getRawValue();
      const payload: VehicleRequest = {
        make: raw.make,
        model: raw.model,
        year: raw.year,
        color: raw.color,
        license_plate: raw.license_plate,
        terms_accepted: raw.terms_accepted,
        ...(this.requiresLicense && raw.license_number.trim()
          ? { license_number: raw.license_number.trim() }
          : {})
      };

      this.vehicleService.registerVehicle(payload).subscribe({
        next: (res: AuthResponse) => {
          this.isSubmitting = false;
          this.successMessage = res.message || 'Tu vehículo ha sido registrado.';
          this.errorMessage = '';
          this.vehicleForm.reset({
            year: new Date().getFullYear(),
            license_number: '',
            terms_accepted: false
          });
          this.syncLicenseValidation();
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