# Security Summary

LARACELL has been migrated from a client-side `localStorage`/Firebase prototype to a production-hardened Node.js + Express + TypeScript backend backed by PostgreSQL (with parameterized queries, transactions, advisory locks, and row-level locking), Argon2id password hashing, server-side sessions, mandatory administrator TOTP 2FA, double-entry integer-cent accounting, encrypted SMS provider credentials, and Ubuntu 24.04 VPS deployment/backup automation.

## Key Security Improvements

- **Backend Architecture & Database Migration**: Replaced Firebase Authentication, Firestore, and `localStorage` source-of-truth state with centralized REST APIs under `/api/v1/*`, PostgreSQL schema (`prisma/schema.prisma`), executable DDL migration (`prisma/migrations/20261222000000_init/migration.sql`) enforcing `CHECK (balance_cents >= 0)` and append-only audit/ledger triggers, and production-safe seeding (`prisma/seed.ts`).
- **Authentication, Sessions & Mandatory Admin 2FA**:
  - Argon2id password hashing (`memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`).
  - `HttpOnly`, `Secure` (in HTTPS/production), `SameSite=Lax` session cookies hashed with SHA-256 in storage; per-session CSRF tokens (`X-CSRF-Token`) required on all cookie-authenticated mutations.
  - Strict rolling 24-hour password-reset policy: max **4 requests per normalized email** enforced atomically in PostgreSQL (`pg_advisory_xact_lock`) and IP abuse controls, returning the exact privacy-safe limit message on the 5th request without revealing account existence. Reset tokens are 32-byte cryptographically random, SHA-256 hashed, single-use, expire in 15 minutes, and invalidate outstanding reset tokens and active sessions on use.
  - Login protection: temporary throttle after 5 consecutive failures in 15 minutes (not permanent lockout), progressive delays, CAPTCHA integration hook, and unusual-IP email alerts.
  - RFC 6238 TOTP 2FA with QR enrollment and 8 SHA-256 hashed single-use recovery codes, mandatory for all admin roles (`super_admin`, `admin`, `finance_manager`, `support_agent`) with step-up re-authentication required for sensitive operations.
  - First-run `POST /api/v1/auth/bootstrap-admin` creates the initial `super_admin` only when zero users exist, then permanently disables itself.
- **Role-Based Access Control & Admin Security Console**: Server-side permission enforcement for all 5 roles, blocks self-role edits and client-supplied role injection, writes immutable audit logs, and exposes `/admin/security` for alerts, blocked IPs, login history, and configurable limits.
- **Wallet, Double-Entry Ledger & FimiPay Webhooks**: Integer-cent accounting (`balanceCents`), atomic transactions preventing negative balances, idempotency keys on deposits/withdrawals/orders, server-computed order pricing, strict HMAC-SHA256 webhook signature verification against the raw request body, replay protection, and amount/currency validation before crediting once.
- **SMS Provider Proxy & Web Hardening**: Backend-only provider calls with AES-256-GCM encrypted credentials, timeouts, exponential backoff, failover, SSRF URL blocking (cloud metadata/loopback/private ranges), Helmet strict CSP, explicit CORS allowlist, HTTP method restriction, payload size limits, disposable email blocking, Redis-first rate limiting with PostgreSQL fallback, and sanitized error responses.
- **Demo/Prototype Risk Removal**: Removed `demo123456` passwords, 1-click admin login, `switchUserRole`, `forceDeliverDemoSMS`, `Test Controls` drawer, `"Admin Approve Now"` client button, hardcoded key placeholders, browser-side provider API keys, and all Firebase code/dependencies. Production startup fails closed when required environment variables are missing.

## PoC Verification

Executed `npm run test:security` (`NODE_ENV=test tsx tests/security.test.ts`), firing real HTTP requests against `createApp()` on an ephemeral localhost port. **19 of 19 test cases passed (0 failed)**:

1. Password reset allows 4 requests per rolling 24h and rejects the 5th (case-insensitive normalization) with the exact required 429 message.
2. Concurrent burst of 6 parallel password-reset requests allows exactly 4 and rejects 2 atomically.
3. Logging out and changing `User-Agent`/device does not reset the password-reset counter.
4. Aging the oldest reset request past 24h automatically frees a slot in the rolling window.
5. Unregistered emails receive identical generic responses and hit the same rate limit (no email enumeration).
6. Reset tokens are stored SHA-256 hashed, expire after 15m, are single-use, and invalidate outstanding tokens and active sessions.
7. Login throttles temporarily after 5 consecutive failures and recovers once the throttle window expires.
8. Admin endpoints return `403 MFA_ENROLLMENT_REQUIRED` until 2FA is enrolled, block disabling mandatory admin 2FA, reject invalid TOTP codes, and grant access with valid TOTP.
9. `POST /api/v1/auth/bootstrap-admin` permanently locks itself (`403`) once any user exists.
10. RBAC rejects unauthenticated requests (`401`), blocks customers from `/api/v1/admin/*` (`403`), ignores client-supplied `role: 'super_admin'` during signup, and forbids self-role changes (`403`).
11. Sensitive admin actions return `403 REAUTH_REQUIRED` after stale re-auth and succeed after `/api/v1/auth/reauth`.
12. Cookie-authenticated mutations without or with an invalid `X-CSRF-Token` return `403`.
13. Overdraft withdrawal returns `400`; duplicate deposit idempotency key returns the existing pending record without auto-crediting.
14. FimiPay webhook rejects invalid HMAC (`401`), amount mismatch (`400`), currency mismatch (`400`), ignores replays and duplicate completion events, credits once, and produces balanced double-entry ledger entries (`sum(debits) === sum(credits)`).
15. Cross-user access to orders (`GET`/`POST cancel`) and SMS messages (`GET`/`POST read`) returns `404` / empty list; client-supplied order price `0.01` is ignored.
16. Disposable email registration (`mailinator.com`) is blocked (`400`).
17. Admin SMS provider creation blocks SSRF targets (`169.254.169.254`, `127.0.0.1`, `localhost`) with `400`.
18. Helmet CSP, `X-Content-Type-Options: nosniff`, disabled `X-Powered-By`, sanitized malformed JSON error (no stack trace), and `403` IP ban enforcement all verified.
19. Production startup exits non-zero when required environment variables are missing.

**Additional Checks Executed**:
- `compile_applet`: Build succeeded.
- `lint_applet` (`tsc --noEmit`): Completed with zero errors.
- Static grep confirmed zero remaining `demo123456`, `switchUserRole`, `forceDeliverDemoSMS`, `pk_live_51Lrc`, or `firebase` references in `src/` or `server/`.
- `bash -n deploy/scripts/backup-postgres.sh deploy/scripts/restore-postgres.sh`: Syntax OK.

**Not Executable in This Container**: Live PostgreSQL DDL migration execution, Redis connection testing, live SMTP delivery, live FimiPay checkout/webhook testing, and live `pg_dump`/restore execution require provisioning PostgreSQL on the target Ubuntu 24.04 VPS (`deploy/DEPLOYMENT_GUIDE.md`).
