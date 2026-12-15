import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PublishTripComponent } from './publish-trip.component';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('PublishTripComponent', () => {
  let component: PublishTripComponent;
  let fixture: ComponentFixture<PublishTripComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublishTripComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    })
    .compileComponents();

    fixture = TestBed.createComponent(PublishTripComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
