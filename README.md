# BlinkChat

BlinkChat is a React and Firebase real-time messaging application.

## Setup

1. Install Node.js 22.12+ and npm.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Set the Firebase web app values from the Firebase console.
5. Run `npm run dev`.

Required environment variables:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

Do not put service-account private keys or admin credentials in Vite environment variables.

## Firebase

Deploy rules with:

```bash
firebase deploy --only firestore:rules,storage
```

For local emulator development set `VITE_USE_FIREBASE_EMULATOR=true` and run:

```bash
firebase emulators:start
```

## Checks

```bash
npm test
npm run lint
npm run build
npm audit
npm run test:rules
npm run test:e2e
```

The production bundle and Firebase security rules are documented in `SECURITY_AUDIT_REPORT.md`,
`SECURITY_REMEDIATION.md`, and `SECURITY_TEST_RESULTS.md`.
