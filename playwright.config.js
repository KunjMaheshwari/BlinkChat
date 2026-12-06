import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 120000,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    headless: true,
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      'npx firebase emulators:exec --project demo-blinkchat --only auth,firestore,storage,functions "env VITE_USE_FIREBASE_EMULATOR=true VITE_FIREBASE_API_KEY=test-api-key VITE_FIREBASE_AUTH_DOMAIN=test.firebaseapp.com VITE_FIREBASE_PROJECT_ID=demo-blinkchat VITE_FIREBASE_STORAGE_BUCKET=demo-blinkchat.appspot.com VITE_FIREBASE_MESSAGING_SENDER_ID=123456 VITE_FIREBASE_APP_ID=1:123456:web:test VITE_FIREBASE_AUTH_EMULATOR_PORT=18099 VITE_FIREBASE_FIRESTORE_EMULATOR_PORT=18080 VITE_FIREBASE_STORAGE_EMULATOR_PORT=19199 VITE_FIREBASE_FUNCTIONS_EMULATOR_PORT=15001 npm run dev -- --host 127.0.0.1 --port 4173"',
    url: "http://127.0.0.1:4173",
    reuseExistingServer: false,
    timeout: 180000,
  },
});
