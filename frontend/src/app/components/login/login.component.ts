import { Component, OnDestroy, inject } from '@angular/core';
import { ReactiveFormsModule, NonNullableFormBuilder, Validators, AbstractControl } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../services/auth.service';
import { ApiResponse } from '../../models/api-response.model';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html'
})
export class LoginComponent implements OnDestroy {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  errorMessage = '';
  isLoading = false;
  showPassword = false;

  unverifiedEmail = '';
  isResending = false;
  resendMessage = '';
  resendError = '';
  resendCooldown = 0;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  loginForm = this.fb.group({
    uaa_email: ['', [Validators.required, Validators.email, this.uaaEmailValidator]],
    password: ['', [Validators.required]]
  });

  ngOnDestroy(): void {
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
    }
  }

  uaaEmailValidator(control: AbstractControl) {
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
    if (this.loginForm.invalid || this.isLoading) return;

    this.isLoading = true;
    this.errorMessage = '';
    this.unverifiedEmail = '';
    this.resendMessage = '';
    this.resendError = '';

    const credentials = this.loginForm.getRawValue();
    this.authService.login(credentials).subscribe({
      next: () => {
        this.isLoading = false;
        this.router.navigate(['/dashboard']);
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading = false;
        this.errorMessage = err.error?.message || 'Error al intentar iniciar sesión.';
        if (err.status === 403 && err.error?.code === 'EMAIL_NOT_VERIFIED') {
          this.unverifiedEmail = credentials.uaa_email;
        }
      }
    });
  }

  onResendVerification(): void {
    if (!this.unverifiedEmail || this.isResending || this.resendCooldown > 0) return;

    this.isResending = true;
    this.resendMessage = '';
    this.resendError = '';

    this.authService.resendVerification({ uaa_email: this.unverifiedEmail }).subscribe({
      next: (res: ApiResponse) => {
        this.isResending = false;
        this.resendMessage = res.message || 'Correo de verificación reenviado.';
        this.startCooldown();
      },
      error: (err: HttpErrorResponse) => {
        this.isResending = false;
        this.resendError = err.error?.message || 'Error al reenviar el correo.';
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