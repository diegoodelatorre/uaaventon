# Architecture Design - UAAventón

UAAventón follows a three-tier Client-Server architecture:

1. **Frontend (Client):** Built with **Angular 19** (Standalone Components), TypeScript, Tailwind CSS v3, and Google Maps JavaScript API (Places New & Geocoding). Handles presentation, reactive form validation, route guards (`authGuard`, `guestGuard`), JWT attachment via HTTP interceptors, and asynchronous REST communication.
2. **Backend (Server):** Built with **Node.js 20**, **Express 5**, and **TypeScript**. Exposes a layered RESTful API responsible for authentication, authorization, input validation, transactional business logic, and transactional email delivery via Brevo.
3. **Database:** **MySQL 8** managed through **Sequelize ORM**, ensuring relational integrity across users, vehicles, trips, bookings, and driver ratings.

## Layered Backend Architecture

To maintain strict separation of concerns and testability, the backend is organized into the following layers:

- **`src/routes/`:** Defines API endpoints (`/api/auth`, `/api/vehicles`, `/api/trips`, `/api/bookings`, `/api/ratings`) and composes middlewares before invoking controllers.
- **`src/middlewares/`:** Cross-cutting request handlers for JWT authentication (`verifyToken`), role enforcement (`requireDriver`), auth rate limiting (`authRateLimiter`), and validation error formatting (`validate`).
- **`src/validators/`:** `express-validator` schemas that trim strings, normalize institutional emails to lowercase, enforce column max lengths, and validate numeric/date constraints.
- **`src/controllers/`:** Orchestrate HTTP request/response lifecycles, extract explicit DTO fields (preventing mass assignment), and translate domain errors into standardized HTTP status codes (`400`, `401`, `403`, `404`, `409`, `413`, `429`, `500`).
- **`src/services/`:** Encapsulate transactional business logic (`sequelize.transaction` with `LOCK.UPDATE`), ownership checks, 2-hour cancellation penalties, rating recalculation, and Brevo email delivery.
- **`src/models/`:** Sequelize ORM models and associations (`User`, `Vehicle`, `Trip`, `TripPassenger`, `Rating`).
- **`src/utils/`:** Reusable helpers for bcrypt password hashing (`password.util.ts`) and cross-role ±20-minute schedule conflict detection (`scheduleConflict.util.ts`).

## Entity-Relationship (ER) Model

The database schema consists of five core entities:

- **Users (`users`):** Institutional student accounts (`@edu.uaa.mx`), verification tokens/expiration, driver status, license number, phone number, and driver/passenger ratings.
- **Vehicles (`vehicles`):** Cars registered by drivers (`1:N` from `users`), with unique license plates.
- **Trips (`trips`):** Published rides linking a driver and vehicle, origin/destination, optional Google Maps coordinates (`destination_lat`, `destination_lng`), seat capacity, fare, schedule, and lifecycle status.
- **Trip_Passengers (`trip_passengers`):** Composite-key junction table (`trip_id`, `user_id`) tracking confirmed and canceled bookings.
- **Ratings (`ratings`):** One-to-five-star driver ratings submitted by confirmed passengers after trip completion.

![ER Model](./img/er_model.png)