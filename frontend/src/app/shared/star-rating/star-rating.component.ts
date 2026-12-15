import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RatingService } from '../../services/rating.service';
import {
  PassengerRatingResponse,
  RatingResponse
} from '../../models/rating.model';

export interface RatingSubmittedEvent {
  tripId: number;
  score: number;
  ratedUserId?: number;
  updatedRating?: string;
}

@Component({
  selector: 'app-star-rating',
  standalone: true,
  imports: [],
  templateUrl: './star-rating.component.html',
  styleUrl: './star-rating.component.css'
})
export class StarRatingComponent {
  private readonly ratingService = inject(RatingService);

  @Input({ required: true }) tripId!: number;
  @Input() targetRole: 'driver' | 'passenger' = 'driver';
  @Input() passengerId: number | null = null;
  @Input() title = '';
  @Input() existingScore: number | null = null;
  @Output() rated = new EventEmitter<RatingSubmittedEvent>();

  readonly stars: number[] = [1, 2, 3, 4, 5];

  selectedScore = 0;
  hoverScore = 0;
  isSubmitting = false;
  successMessage = '';
  errorMessage = '';

  get headingLabel(): string {
    if (this.title.trim()) return this.title.trim();
    return this.targetRole === 'passenger'
      ? 'Califica a este pasajero'
      : 'Califica a tu conductor';
  }

  isFilled(star: number): boolean {
    const current = this.hoverScore || this.selectedScore;
    return star <= current;
  }

  setHover(star: number): void {
    if (this.isSubmitting) return;
    this.hoverScore = star;
  }

  clearHover(): void {
    this.hoverScore = 0;
  }

  selectScore(star: number): void {
    if (this.isSubmitting) return;
    this.selectedScore = star;
    this.errorMessage = '';
  }

  submitRating(): void {
    if (this.selectedScore < 1 || this.isSubmitting) return;

    const score = this.selectedScore;
    this.isSubmitting = true;
    this.errorMessage = '';
    this.successMessage = '';

    if (this.targetRole === 'passenger' && this.passengerId !== null) {
      const targetPassengerId = this.passengerId;
      this.ratingService
        .ratePassenger(this.tripId, { passenger_id: targetPassengerId, score })
        .subscribe({
          next: (res: PassengerRatingResponse) => {
            this.isSubmitting = false;
            this.successMessage =
              res.message || 'Calificación al pasajero registrada exitosamente';
            this.rated.emit({
              tripId: this.tripId,
              score,
              ratedUserId: targetPassengerId,
              updatedRating: res.passenger_rating
            });
          },
          error: (err: HttpErrorResponse) => {
            this.isSubmitting = false;
            this.errorMessage =
              err.error?.message || 'No se pudo registrar tu calificación.';
          }
        });
      return;
    }

    this.ratingService.rateDriver(this.tripId, { score }).subscribe({
      next: (res: RatingResponse) => {
        this.isSubmitting = false;
        this.successMessage = res.message || 'Calificación registrada exitosamente';
        this.rated.emit({
          tripId: this.tripId,
          score,
          updatedRating: res.driver_rating
        });
      },
      error: (err: HttpErrorResponse) => {
        this.isSubmitting = false;
        this.errorMessage =
          err.error?.message || 'No se pudo registrar tu calificación.';
      }
    });
  }
}
