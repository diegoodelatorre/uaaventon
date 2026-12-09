import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { MyBookingsListComponent } from '../my-bookings-list/my-bookings-list.component';
import { MyPublishedTripsListComponent } from '../my-published-trips-list/my-published-trips-list.component';

@Component({
  selector: 'app-my-trips',
  standalone: true,
  imports: [RouterLink, NavbarComponent, MyBookingsListComponent, MyPublishedTripsListComponent],
  templateUrl: './my-trips.component.html',
  styleUrl: './my-trips.component.css'
})
export class MyTripsComponent {
  private readonly authService = inject(AuthService);

  activeTab: 'bookings' | 'published' = 'bookings';

  get isDriver(): boolean {
    return this.authService.isDriver();
  }

  setTab(tab: 'bookings' | 'published'): void {
    this.activeTab = tab;
  }
}