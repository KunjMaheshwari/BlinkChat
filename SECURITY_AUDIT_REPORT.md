# Security Audit Report

## Executive summary

The BlinkChat React/Firebase application was reviewed for authentication, authorization, input,
messaging, browser security, dependency, and configuration risks. Critical and high application
risks were remediated through strict Firestore and Storage rules, centralized validation, route
protection, environment validation, and browser security headers.

## Scope

- React application and routing
- Firebase Authentication integration
- Firestore conversation and message data
- Firebase Storage uploads
- Package dependencies and lockfile
- Vercel deployment configuration

## Findings and remediation

| Severity | Finding | Remediation |
| --- | --- | --- |
| HIGH | Firestore rules permitted unsafe message/conversation writes | Restricted participant membership, sender identity, field shape, message append behavior, and immutable conversation fields |
| HIGH | Storage allowed broad authenticated chat image access | Added chat upload metadata and participant read checks |
| MEDIUM | Firebase configuration was hard-coded as fallbacks | Removed committed fallback Firebase values; startup now requires explicit environment variables |
| MEDIUM | Missing browser security headers and CSP | Added CSP, framing, MIME, referrer, and permissions headers |
| MEDIUM | Control-character regex handling | Replaced regex filtering with bounded character-code filtering |
| MEDIUM | Development toolchain vulnerabilities | Upgraded Vite, Vitest, and React plugin; retained a patched grpc-js override |
| MEDIUM | Signup queried profiles before authentication | Authentication now precedes username lookup; denied unsigned-in database reads can no longer block signup |
| LOW | Bundle splitting was ineffective | Added explicit React and Firebase chunk boundaries |

## React Router assessment

The application uses React Router 7.18.7. Routes are limited to `/`, `/chat`, `/profile`, and
the wildcard redirect. The installed release is above affected vulnerable trailing-slash ranges.
Trailing-slash matching is covered by the route regression test.

## Remaining risks

- Username reservations and account creation are now server-managed, but existing legacy
  profiles must be migrated through the documented additive migration script before old
  reservations can be considered complete.
- Live testing against a real production Firebase project was not performed. All executed
  authentication, database, Storage, and browser tests used the local demo emulator project.
- Password-reset delivery was not exercised because the emulator environment does not prove
  production email configuration.
