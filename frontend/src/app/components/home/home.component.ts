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

  readonly minDate = this.getLocalDateString();

  quickSearchForm = this.fb.group({
    origin: [''],
    destination: [''],
    date: ['']
  });

  get isAuthenticated(): boolean {
    return this.authService.isAuthenticated();
  }

  private getLocalDateString(): string {
    const now = new Date();
    const tzOffsetMs = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - tzOffsetMs).toISOString().slice(0, 10);
  }

  onQuickSearch(): void {
    if (!this.isAuthenticated) {
      this.router.navigate(['/login']);
      return;
    }

    const { origin, destination, date } = this.quickSearchForm.getRawValue();
    const queryParams: Record<string, string> = {};

    if (origin.trim()) {
      queryParams['origin'] = origin.trim();
    }
    if (destination.trim()) {
      queryParams['destination'] = destination.trim();
    }
    if (date.trim()) {
      queryParams['date'] = date.trim();
    }

    this.router.navigate(['/search-trips'], { queryParams });
  }
}