import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule],
  templateUrl: './home.component.html'
})
export class HomeComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  quickSearchForm = this.fb.group({
    origin: [''],
    destination: ['']
  });

  get isAuthenticated(): boolean {
    return this.authService.isAuthenticated();
  }

  onQuickSearch(): void {
    if (!this.isAuthenticated) {
      this.router.navigate(['/login']);
      return;
    }

    const { origin, destination } = this.quickSearchForm.getRawValue();
    const queryParams: Record<string, string> = {};

    if (origin.trim()) {
      queryParams['origin'] = origin.trim();
    }
    if (destination.trim()) {
      queryParams['destination'] = destination.trim();
    }

    this.router.navigate(['/search-trips'], { queryParams });
  }
}