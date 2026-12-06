# Security Remediation

## Firestore authorization

**Changed files:** `firestore.rules`

Restricted signed-in participant membership, sender UID, field shape, append-only message
updates, text/image validation, and immutable conversation fields.

## Storage authorization

**Changed files:** `storage.rules`, `src/lib/upload.js`, `src/components/ChatBox/ChatBox.jsx`

Chat uploads now carry conversation and participant metadata and can be read only by the
stored participants. Profile uploads remain owner writable and signed-in readable.

## Input validation

**Changed files:** `src/lib/validation.js`, `src/lib/validation.test.js`

Centralized validation limits text sizes, strips control characters, validates usernames,
emails, passwords, image types/sizes, and rejects unsafe URLs.

## Environment and browser hardening

**Changed files:** `src/config/firebase.js`, `.env.example`, `vercel.json`

Removed hard-coded Firebase fallback configuration, added startup environment checks, and
added CSP and browser security headers.

## Dependency hardening

**Changed files:** `package.json`, `package-lock.json`, `vite.config.js`

Upgraded the Vite/Vitest toolchain, added a patched `@grpc/grpc-js` override, and confirmed
no production dependency vulnerabilities.

## Authentication and test hardening

**Changed files:** `src/config/firebase.js`, `firebase.json`, `eslint.config.js`,
`playwright.config.js`, `tests/rules.test.js`, `tests/e2e/blinkchat.e2e.spec.js`

Fixed signup to authenticate before querying user profiles, migrated linting to a flat
ESLint 9 configuration without suppressed rules, configured demo Firebase emulator ports,
and added executable Firestore, Storage, and two-context browser verification.
