# Security & Quality

## Secrets & Environment

- Never commit `.env.local`, API keys, bearer tokens, or signing keys.
- All `EXPO_PUBLIC_*` variables are bundled into the client binary and must be treated as public. Never place server secrets in the app.
- In production (`EXPO_PUBLIC_APP_ENV=prod`), only `https://` API URLs are permitted.

## Logging & Privacy

- Never log bearer tokens, passwords, OTP codes, recovery codes, emails, or customer message bodies—even in `__DEV__`.
- Passwords never leave forms except directly to `authApi`; never persist passwords or recovery codes to disk.
- Store tokens exclusively in `expo-secure-store` (iOS Keychain / Android Keystore) on native devices.

## TypeScript & Testing

- `"strict": true` in `tsconfig.json`. Never use `any` or `@ts-ignore` to silence type errors.
- Validate all API responses and deep-link params with `zod`.
- Write Jest unit tests for API clients, URL resolution, error mapping, and state stores.
- Before handing off any task: run `npm run typecheck` and `npm test` and confirm both pass.
