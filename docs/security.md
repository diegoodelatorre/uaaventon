# Security Controls - UAAventón

To protect confidentiality, integrity, and availability across the UAAventón platform, the following security controls are implemented and verified through automated tests:

### 1. Institutional Identity & Explicit Email Verification
- Registration and login strictly enforce `@edu.uaa.mx` emails (trimmed and normalized to lowercase) on both frontend and backend.
- Verification tokens are generated with `crypto.randomBytes(32)`, stored in MySQL as **SHA-256 hashes**, expire after **24 hours**, and require an explicit user click on `/verify-email` (`POST /api/auth/verify-email`) so automated institutional email scanners cannot pre-consume tokens.
- Unverified accounts are blocked from logging in (`403 EMAIL_NOT_VERIFIED`), and verification resend requests enforce a **60-second cooldown** (`429`).

### 2. Password Hashing & Session Security
- Passwords are never stored in plaintext; they are hashed using **bcrypt with 12 salt rounds** (`password.util.ts`).
- Stateless authentication uses signed **JWTs** (`24h` expiration) validated by `verifyToken`, with role-based access control (`requireDriver`) and route guards (`authGuard`, `guestGuard`) on the frontend.

### 3. Input Validation, Mass Assignment & XSS/Injection Prevention
- All mutating endpoints pass through `express-validator` middleware enforcing types, `.trim()`, and database column max lengths.
- Parameterized queries via **Sequelize ORM** mitigate SQL Injection.
- Controllers explicitly pick allowed DTO fields instead of spreading `req.body`, and `POST /api/trips` always initializes `available_seats = total_seats`.
- `EmailService.sendVerificationEmail` escapes HTML special characters (`escapeHtml`) in user names before rendering Brevo templates.

### 4. API Hardening, Rate Limiting & Data Privacy
- **Helmet** sets secure HTTP response headers, **CORS** enforces an explicit origin allowlist, and `express.json({ limit: "100kb" })` rejects oversized payloads (`413`).
- Public authentication endpoints (`/register`, `/login`, `/verify-email`, `/resend-verification`) are protected with `express-rate-limit` (20 requests / 15 min per IP, bypassed cleanly when `NODE_ENV === "test"`).
- Driver and passenger phone numbers are withheld in public trip queries and only exposed to confirmed participants for WhatsApp coordination.

### 5. Secrets Management
- Database credentials, `JWT_SECRET`, `EMAIL_API_KEY`, and `GOOGLE_MAPS_API_KEY` are never committed to Git. Backend secrets are documented in `backend/.env.example`, and production keys are injected securely via Render environment variables (`frontend/set-env.js` replaces `__GOOGLE_MAPS_API_KEY__` at build time).