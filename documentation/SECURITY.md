# CAMPUS360 — Security & Privacy Architecture

**Creator:** Pradeepto Dixit

## Implemented Security Controls
- **Password Hashing:** `bcryptjs` with salt rounds, `passwordHash` excluded from queries (`select: false`) and JSON serialization.
- **Authentication:** Signed JWT (`issuer: 'campus360'`, `audience: 'campus360-users'`) accepted via `Authorization: Bearer` header or `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production).
- **Least-Privilege RBAC:** Five distinct roles (`STUDENT`, `FACULTY`, `DEPARTMENT_ADMIN`, `ADMIN`, `SUPER_ADMIN`). Public registration strictly enforces `STUDENT` role and ignores any client-supplied role.
- **Institution Isolation:** Authenticated requests derive `institutionId` exclusively from the active database user record and scope every query accordingly.
- **Input Validation & Injection Defense:** Zod schemas validate every body payload; `express-mongo-sanitize` plus recursive key-stripping remove `$`-operators and prototype-pollution keys (`__proto__`, `constructor`, `prototype`); regex searches escape user input.
- **HTTP Hardening:** `helmet` security headers, origin-checked CORS, IP-based rate limiting (`express-rate-limit` with stricter auth window).
- **Atomic Concurrency:** Event registration uses conditional MongoDB `$expr: { $lt: ['$registeredCount', '$capacity'] }` updates to prevent overbooking.
- **Audit Logging:** Security-relevant actions (registration, login, role changes, department/course creation, event approvals, emergency broadcasts) persist in `auditlogs`.
- **Privacy Controls:** Public profiles obey user-configured visibility toggles; Campus Pulse enforces minimum cohort thresholds; Student Success Radar provides supportive explanations without punitive scoring; JSON data export is available in Settings.
- **Public UI Link Policy:** Zero external GitHub, Live Demo, or Source Code access links exist inside the public web interface.
- **Error Handling:** Production error responses suppress stack traces and internal database errors.

## Remaining Hardening Opportunities
- Refresh-token rotation with server-side revocation store.
- Multi-factor authentication (TOTP) for administrator accounts.
- Malware scanning and signed URLs for Cloudinary uploads in strict enterprise deployments.
