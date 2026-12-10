import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../services/auth.service';
import { ApiResponse } from '../../models/api-response.model';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './verify-email.component.html',
  styleUrl: './verify-email.component.css'
})
export class VerifyEmailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly authService = inject(AuthService);

  status: 'pending' | 'loading' | 'success' | 'error' = 'pending';
  message = 'Haz clic en el botón para confirmar tu correo institucional y activar tu cuenta.';
  private token = '';

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token')?.trim();

    if (!token) {
      this.status = 'error';
      this.message = 'Enlace de verificación inválido o incompleto.';
      return;
    }

    this.token = token;
    this.status = 'pending';
  }

  confirmVerification(): void {
    if (!this.token || this.status === 'loading') return;

    this.status = 'loading';
    this.message = 'Verificando tu correo institucional...';

    this.authService.verifyEmail({ token: this.token }).subscribe({
      next: (res: ApiResponse) => {
        this.status = 'success';
        this.message = res.message || 'Correo verificado exitosamente. Ya puedes iniciar sesión.';
      },
      error: (err: HttpErrorResponse) => {
        this.status = 'error';
        this.message =
          err.error?.message || 'El enlace de verificación es inválido o ha expirado.';
      }
    });
  }
}