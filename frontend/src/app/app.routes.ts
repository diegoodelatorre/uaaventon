import { Routes } from '@angular/router';
import { HomeComponent } from './components/home/home.component';
import { LoginComponent } from './components/login/login.component';
import { RegisterComponent } from './components/register/register.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { VehicleRegisterComponent } from './components/vehicle-register/vehicle-register.component';
import { PublishTripComponent } from './components/publish-trip/publish-trip.component';
import { TripDetailsComponent } from './components/trip-details/trip-details.component';
import { SearchTripsComponent } from './components/search-trips/search-trips.component';
import { MyTripsComponent } from './components/my-trips/my-trips.component';
import { authGuard } from './guards/auth.guard';
import { guestGuard } from './guards/guest.guard';
import { VerifyEmailComponent } from '../app/components/verify-email/verify-email.component';
import { ProfileComponent } from './components/profile/profile.component';

export const routes: Routes = [
  { path: '', component: HomeComponent, pathMatch: 'full' },
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'register', component: RegisterComponent, canActivate: [guestGuard] },
  { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] },
  { path: 'vehicle-register', component: VehicleRegisterComponent, canActivate: [authGuard] },
  { path: 'publish-trip', component: PublishTripComponent, canActivate: [authGuard] },
  { path: 'trips/:id', component: TripDetailsComponent, canActivate: [authGuard] },
  { path: 'search-trips', component: SearchTripsComponent, canActivate: [authGuard] },
  { path: 'my-trips', component: MyTripsComponent, canActivate: [authGuard] },
  { path: 'verify-email', component: VerifyEmailComponent },
  { path: 'profile', component: ProfileComponent, canActivate: [authGuard] },
  { path: '**', redirectTo: '' }
];