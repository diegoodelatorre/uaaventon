import { Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import {
  ProfileResponse,
  ProfileUpdateRequest,
  ProfileUpdateResponse,
  UserProfile,
  UserStats
} from '../../models/user.model';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, DatePipe, NavbarComponent],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css'
})
export class ProfileComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);

  user: UserProfile | null = null;
  stats: UserStats = {
    trips_as_driver: 0,
    completed_trips_as_driver: 0,
    trips_as_passenger: 0,
    completed_trips_as_passenger: 0,
    vehicles_count: 0
  };

  isLoading = true;
  loadError = '';
  isSaving = false;
  successMessage = '';
  errorMessage = '';

  profileForm = this.fb.group({
    first_name: ['', [Validators.required, Validators.maxLength(50)]],
    last_name: ['', [Validators.required, Validators.maxLength(50)]],
    phone_number: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
    license_number: ['']
  });

  get userInitials(): string {
    if (!this.user) return this.authService.getInitials();
    const first = this.user.first_name?.trim().charAt(0) || '';
    const last = this.user.last_name?.trim().charAt(0) || '';
    return `${first}${last}`.toUpperCase() || 'UA';
  }

  ngOnInit(): void {
    this.loadProfile();
  }

  private loadProfile(): void {
    this.isLoading = true;
    this.loadError = '';

    this.authService.getProfile().subscribe({
      next: (res: ProfileResponse) => {
        this.user = res.user;
        if (res.stats) {
          this.stats = res.stats;
        }
        this.patchFormFromUser(res.user);
        this.isLoading = false;
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading = false;
        this.loadError =
          err.error?.message || 'No se pudo cargar la información de tu perfil.';
      }
    });
  }

  private patchFormFromUser(user: UserProfile): void {
    const licenseCtrl = this.profileForm.controls.license_number;
    if (user.is_driver) {
      licenseCtrl.setValidators([Validators.required, Validators.minLength(3), Validators.maxLength(50)]);
    } else {
      licenseCtrl.clearValidators();
    }
    licenseCtrl.updateValueAndValidity();

    this.profileForm.patchValue({
      first_name: user.first_name ?? '',
      last_name: user.last_name ?? '',
      phone_number: user.phone_number ?? '',
      license_number: user.license_number ?? ''
    });
    this.profileForm.markAsPristine();
  }

  onSubmit(): void {
    if (this.isSaving || !this.user) return;

    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.isSaving = true;
    this.successMessage = '';
    this.errorMessage = '';

    const raw = this.profileForm.getRawValue();
    const payload: ProfileUpdateRequest = {
      first_name: raw.first_name.trim(),
      last_name: raw.last_name.trim(),
      phone_number: raw.phone_number.trim(),
      ...(this.user.is_driver && raw.license_number.trim()
        ? { license_number: raw.license_number.trim() }
        : {})
    };

    this.authService.updateProfile(payload).subscribe({
      next: (res: ProfileUpdateResponse) => {
        this.isSaving = false;
        this.user = res.user;
        this.patchFormFromUser(res.user);
        this.successMessage = res.message || 'Perfil actualizado exitosamente';
      },
      error: (err: HttpErrorResponse) => {
        this.isSaving = false;
        this.errorMessage =
          err.error?.message || 'Ocurrió un error al guardar los cambios.';
      }
    });
  }
}