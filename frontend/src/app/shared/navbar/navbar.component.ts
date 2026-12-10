import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.component.html'
})
export class NavbarComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  ngOnInit(): void {
    if (this.authService.isAuthenticated() && !this.authService.hasUserName()) {
      this.authService.getProfile().subscribe({ error: () => {} });
    }
  }

  get isDriver(): boolean {
    return this.authService.isDriver();
  }

  get firstName(): string {
    return this.authService.getFirstName() || 'Mi perfil';
  }

  get userInitials(): string {
    return this.authService.getInitials();
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}