import { Component, OnDestroy, inject } from '@angular/core';
import { NonNullableFormBuilder, Validators, ReactiveFormsModule, AbstractControl, ValidationErrors } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ApiResponse } from '../../models/api-response.model';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.component.html'
})
export class RegisterComponent implements OnDestroy {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);

  successMessage = '';
  errorMessage = '';
  isLoading = false;
  showPassword = false;

  registrationCompleted = false;
  registeredEmail = '';
  isResending = false;
  resendMessage = '';
  resendError = '';
  resendCooldown = 0;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  registerForm = this.fb.group({
    first_name: ['', Validators.required],
    last_name: ['', Validators.required],
    uaa_email: ['', [Validators.required, Validators.email, this.uaaEmailValidator]],
    phone_number: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  ngOnDestroy(): void {
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
    }
  }

  uaaEmailValidator(control: AbstractControl): ValidationErrors | null {
    const email = control.value as string;
    if (email && !email.endsWith('@edu.uaa.mx')) {
      return { nonInstitutionalEmail: true };
    }
    return null;
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  onSubmit(): void {
    if (this.isLoading) return;

    if (this.registerForm.valid) {
      this.isLoading = true;
      this.errorMessage = '';
      this.successMessage = '';

      const payload = this.registerForm.getRawValue();
      this.authService.register(payload).subscribe({
        next: (res: ApiResponse) => {
          this.isLoading = false;
          this.registeredEmail = payload.uaa_email;
          this.registrationCompleted = true;
          this.successMessage =
            res.message || 'Revisa tu correo institucional para verificar tu cuenta.';
          this.registerForm.reset();
          this.startCooldown();
        },
        error: (err: HttpErrorResponse) => {
          this.isLoading = false;
          this.errorMessage = err.error?.message || 'Error en el registro.';
          this.successMessage = '';
        }
      });
    } else {
      this.registerForm.markAllAsTouched();
    }
  }

  onResendEmail(): void {
    if (!this.registeredEmail || this.isResending || this.resendCooldown > 0) return;

    this.isResending = true;
    this.resendMessage = '';
    this.resendError = '';

    this.authService.resendVerification({ uaa_email: this.registeredEmail }).subscribe({
      next: (res: ApiResponse) => {
        this.isResending = false;
        this.resendMessage = res.message || 'Nuevo correo de verificación enviado.';
        this.startCooldown();
      },
      error: (err: HttpErrorResponse) => {
        this.isResending = false;
        this.resendError = err.error?.message || 'No se pudo reenviar el correo.';
      }
    });
  }

  private startCooldown(): void {
    if (this.cooldownTimer) clearInterval(this.cooldownTimer);
    this.resendCooldown = 60;
    this.cooldownTimer = setInterval(() => {
      this.resendCooldown--;
      if (this.resendCooldown <= 0 && this.cooldownTimer) {
        clearInterval(this.cooldownTimer);
        this.cooldownTimer = null;
      }
    }, 1000);
  }
}