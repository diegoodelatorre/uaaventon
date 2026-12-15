# Use Cases - UAAventón

**System Actors:**
1. **Student (Passenger):** Verified UAA student searching for and booking rides.
2. **Driver:** Student who has registered at least one vehicle and driver's license (`is_driver = true`) to publish and manage rides.

**Implemented Use Cases:**
- **UC01 - Registration & Email Verification:** Register with a `@edu.uaa.mx` account, receive a verification link via Brevo, and explicitly activate the account before logging in.
- **UC02 - Authentication & Profile Management:** Log in with institutional credentials, view trip/vehicle statistics, and update personal data (`first_name`, `last_name`, `phone_number`, and `license_number` for drivers).
- **UC03 - Driver Onboarding & Vehicle Management:** Register one or more vehicles (providing driver's license and liability declaration on first registration), automatically upgrading the account to Driver.
- **UC04 - Publish Trip:** Select a registered vehicle, specify origin, destination (with optional Google Maps Places/pin selection), departure time, seats (1–8), and fare. Enforces ±20-minute cross-role schedule conflict validation.
- **UC05 - Search & View Trip Details:** Filter upcoming scheduled trips with available seats by origin, destination, and date, and view route details and destination map.
- **UC06 - Immediate Seat Booking & WhatsApp Coordination:** Book an available seat inside a row-locked transaction (enforcing ±20-minute conflict checks), unlocking direct WhatsApp contact between driver and passenger.
- **UC07 - Trip Completion & Cancellation with 2-Hour Penalty:** Drivers can complete a trip 20+ minutes after departure; both drivers and passengers can cancel upcoming trips/bookings, incurring an automatic `-0.5` star rating penalty if canceled within 2 hours of departure.
- **UC08 - Bidirectional Rating:** Upon trip completion, confirmed passengers can rate the driver (1–5 stars) and the driver can rate each confirmed passenger (1–5 stars), independently recalculating `driver_rating` and `passenger_rating`.

![Use Cases Diagram](./img/use_cases.png)