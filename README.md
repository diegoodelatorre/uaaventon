# UAAventón — Institutional Ridesharing Platform

Web application built for students of the **Universidad Autónoma de Aguascalientes (UAA)** to share daily commutes between campus and surrounding destinations, reducing transportation costs within a verified university community.

## Live Deployment

- **Frontend (Render Static Site):** https://uaaventon-web.onrender.com
- **Backend API (Render Web Service):** https://uaaventon-api.onrender.com

## Architecture & Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Angular 19 (Standalone Components), TypeScript, Tailwind CSS v3, RxJS, Google Maps JavaScript API (Places New & Geocoding) |
| **Backend** | Node.js 20, Express 5, TypeScript, Sequelize ORM, MySQL 8 |
| **Security** | JWT (`jsonwebtoken`), bcrypt (12 salt rounds), Helmet, CORS allowlist, `express-validator`, `express-rate-limit`, HTML escaping for transactional emails |
| **Email & Integrations** | Brevo Transactional Email API, WhatsApp deep links (`wa.me`) |
| **Testing & CI/CD** | Vitest + Supertest + V8 Coverage (≥90% threshold), Karma/Jasmine, Cypress E2E, GitHub Actions, Render Auto-Deploy |

### Layered Backend Structure
- `src/routes/` — Express route definitions and middleware composition (`verifyToken`, `requireDriver`, `authRateLimiter`, `validate`).
- `src/validators/` — Server-side input validation, trimming, email normalization, and max-length enforcement.
- `src/controllers/` — HTTP request/response orchestration and explicit DTO extraction (no mass assignment).
- `src/services/` — Transactional business logic, ownership checks, cancellation penalties, rating recalculation, and schedule conflict enforcement.
- `src/models/` — Normalized Sequelize models and associations (`User`, `Vehicle`, `Trip`, `TripPassenger`, `Rating`).
- `src/utils/` — Password hashing (`bcrypt`) and ±20-minute cross-role schedule conflict verification.

## Implemented Functional Requirements

1. **Exclusive Institutional Authentication & Explicit Email Verification:** Registration and login require `@edu.uaa.mx` emails. Accounts remain blocked (`403 EMAIL_NOT_VERIFIED`) until the user explicitly clicks **"Activar mi cuenta"** on `/verify-email?token=...` (preventing institutional email link scanners from pre-consuming tokens).
2. **Profile Management & Activity Statistics:** Students can view read-only institutional badges, ratings, and trip/vehicle stats on `/profile`, and update personal details (`first_name`, `last_name`, `phone_number`, and `license_number` for drivers) with immediate JWT and navbar synchronization.
3. **Driver Onboarding & Fleet Management:** Any student can register one or more vehicles (with license number and liability declaration on first registration), automatically upgrading their role to driver and refreshing their JWT.
4. **Trip Publishing with Google Maps Pin & ±20-Minute Conflict Check:** Drivers select one of their registered vehicles, set origin, destination (with optional interactive Google Maps pin / Places autocomplete), departure time, seats (1–8), and fare. Publishing or booking overlapping active trips within **±20 minutes** across driver/passenger roles is rejected with `409 Conflict`.
5. **Trip Search & Immediate Seat Booking:** Passengers filter upcoming available trips by origin, destination, and date, inspect trip details and destination map, and immediately book seats inside a row-locked database transaction.
6. **Private WhatsApp Coordination:** Driver and passenger phone numbers are withheld until a seat is booked; confirmed participants coordinate directly via pre-filled WhatsApp links. Payments are handled externally between students.
7. **Trip Lifecycle, 2-Hour Cancellation Penalty & Driver Ratings:**
   - Drivers and passengers canceling within **2 hours** of departure receive an automatic **-0.5 star** rating penalty.
   - Drivers can mark a trip as `completed` at least **20 minutes** after departure.
   - Confirmed participants on completed trips can submit bidirectional **1–5 star ratings** (passengers rate the driver and drivers rate each confirmed passenger), automatically recalculating `driver_rating` and `passenger_rating` independently.

## Local Setup & Configuration

### Prerequisites
- Node.js 20+ and npm
- MySQL 8+

### 1. Backend Setup
```bash
cd backend
cp .env.example .env
# Edit .env with your local MySQL credentials, JWT_SECRET, and Brevo keys
npm ci
npm run dev

The API runs by default at `http://localhost:3000/api`.

### 2. Frontend Setup
```bash
cd frontend
npm ci
npm start
```
The web application runs at `http://localhost:4200`.

> **Google Maps API Key (No Secrets in Git):** `frontend/src/environments/environment.ts` and `environment.development.ts` store the placeholder `__GOOGLE_MAPS_API_KEY__`. During production builds (`npm run build`), `frontend/set-env.js` injects the `GOOGLE_MAPS_API_KEY` environment variable automatically. Without a key, the app degrades gracefully and allows manual text destinations.

## Automated Tests & Coverage (≥90%)

### Backend Integration Tests & Coverage Report
```bash
cd backend
npm run build
npm run typecheck:test
npm run test:coverage
```
Vitest enforces a **≥90% threshold** on lines, functions, branches, and statements via `@vitest/coverage-v8`. The HTML report is generated at `backend/coverage/index.html`.

### Frontend Unit Tests (Angular)
```bash
cd frontend
npm run test:ci
```

### End-to-End Tests (Cypress)
```bash
cd frontend
# Linux / CI (starts Angular dev server automatically):
npm run e2e:ci

# Or manually in two terminals (recommended on Windows 11):
# Terminal 1: npm start
# Terminal 2: npm run cy:run
```
E2E specs under `frontend/cypress/e2e/` cover:
- `auth-verification.cy.ts` — Route guards, registration, blocked unverified login, explicit email verification.
- `booking.cy.ts` — Login, search filters, seat booking modal, full-trip state, WhatsApp unlock.
- `driver-flow.cy.ts` — First vehicle registration, role upgrade, trip publishing, ±20-minute conflict feedback.
- `my-trips.cy.ts` — Late cancellation penalty warning, star rating submission, driver trip completion.
- `profile.cy.ts` — Profile stats, personal info editing, immediate navbar identity sync.

## Gitflow & CI/CD Pipeline

- **Branching Strategy:** `main` (production releases), `development` (integration), and `feature/*` branches merged via Pull Requests.
- **Continuous Integration (`.github/workflows/ci-cd.yml`):** Every push and PR to `development` or `main` runs:
  1. Backend TypeScript build, test typecheck, and Vitest integration suite with ≥90% coverage enforcement + coverage artifact upload.
  2. Frontend production build, Angular headless unit tests, and Cypress E2E suite + failure screenshot upload.
- **Continuous Deployment:** Render automatically deploys the backend web service and frontend static site from `main` after CI checks pass, injecting environment variables (`DB_*`, `JWT_SECRET`, `EMAIL_API_KEY`, `GOOGLE_MAPS_API_KEY`) securely from Render dashboard settings.