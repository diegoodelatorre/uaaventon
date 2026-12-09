import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RatingService } from '../../services/rating.service';
import { RatingResponse } from '../../models/rating.model';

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
  @Input() existingScore: number | null = null;
  @Output() rated = new EventEmitter<{ tripId: number; score: number }>();

  readonly stars: number[] = [1, 2, 3, 4, 5];

  selectedScore = 0;
  hoverScore = 0;
  isSubmitting = false;
  successMessage = '';
  errorMessage = '';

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

    this.ratingService.rateDriver(this.tripId, { score }).subscribe({
      next: (res: RatingResponse) => {
        this.isSubmitting = false;
        this.successMessage = res.message || 'Calificacion registrada exitosamente';
        this.rated.emit({ tripId: this.tripId, score });
      },
      error: (err: HttpErrorResponse) => {
        this.isSubmitting = false;
        this.errorMessage = err.error?.message || 'No se pudo registrar tu calificacion.';
      }
    });
  }
}
