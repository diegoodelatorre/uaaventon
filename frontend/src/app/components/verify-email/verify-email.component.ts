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

  status: 'loading' | 'success' | 'error' = 'loading';
  message = 'Verificando tu correo institucional...';

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token')?.trim();

    if (!token) {
      this.status = 'error';
      this.message = 'Enlace de verificación inválido o incompleto.';
      return;
    }

    this.authService.verifyEmail({ token }).subscribe({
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