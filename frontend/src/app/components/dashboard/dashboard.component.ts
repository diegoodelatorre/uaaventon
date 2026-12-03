import { Component, OnInit, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { ProfileResponse, PhoneUpdateResponse } from '../../models/user.model';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, NavbarComponent],
  templateUrl: './dashboard.component.html'
})
export class DashboardComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);

  showPhoneBanner = false;
  isSavingPhone = false;
  phoneSuccessMessage = '';
  phoneErrorMessage = '';

  phoneForm = this.fb.group({
    phone_number: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]]
  });

  get isDriver(): boolean {
    return this.authService.isDriver();
  }

  ngOnInit(): void {
    this.authService.getProfile().subscribe({
      next: (res: ProfileResponse) => {
        const phone = res.user?.phone_number;
        this.showPhoneBanner = !phone || phone.trim() === '';
      },
      error: () => {
        this.showPhoneBanner = false;
      }
    });
  }

  onSavePhone(): void {
    if (this.isSavingPhone) return;

    if (this.phoneForm.valid) {
      this.isSavingPhone = true;
      this.phoneErrorMessage = '';
      this.phoneSuccessMessage = '';

      this.authService.updatePhone(this.phoneForm.getRawValue()).subscribe({
        next: (res: PhoneUpdateResponse) => {
          this.isSavingPhone = false;
          this.phoneSuccessMessage = res.message || 'Teléfono actualizado exitosamente';
          setTimeout(() => {
            this.showPhoneBanner = false;
          }, 1500);
        },
        error: (err: HttpErrorResponse) => {
          this.isSavingPhone = false;
          this.phoneErrorMessage = err.error?.message || 'Error al actualizar el teléfono.';
        }
      });
    } else {
      this.phoneForm.markAllAsTouched();
    }
  }
}