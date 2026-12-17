# Social sign-in (Google and Apple)

## Google: server-mediated flow

Google blocks custom-scheme redirects (`sazai://`) for WEB OAuth clients, so the app never sends one to Google.

1. App opens `GET {API}/auth/google/mobile?redirect_uri=sazai://oauth/callback` in the auth browser.
2. Server checks `redirect_uri` against `GOOGLE_MOBILE_REDIRECT_URIS`, stores a single-use `state` in cache (10 min), redirects to Google with the existing https callback.
3. Existing `/auth/google/callback` sees a mobile `state`, consumes it, and redirects to `sazai://oauth/callback?code=<one-time code>` (60 s, stored hashed) or `?error=cancelled|failed`.
4. App calls `POST /api/mobile/v1/auth/social/google/exchange {code}` and gets the normal sign-in payload (token, 2FA challenge, or registration ticket).

Backend env: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (https), optional `GOOGLE_MOBILE_REDIRECT_URIS` (comma list, default `sazai://oauth/callback`).
Google Cloud Console: no change; the WEB client keeps only its https redirect URI.
App env: `EXPO_PUBLIC_GOOGLE_SIGN_IN=true`. The `EXPO_PUBLIC_GOOGLE_*_CLIENT_ID` values are no longer used.

## Apple

Apple uses the native iOS sheet (`expo-apple-authentication`), not a browser redirect, so it does **not** have the custom-scheme error. The button shows on iOS only.

Flow: `POST auth/social/apple/nonce` -> native sign-in with that nonce -> `POST auth/social/login {provider: apple, identity_token, nonce}`.

Setup checklist:
- Apple Developer: App ID `net.sazai.app` has the "Sign in with Apple" capability.
- `app.json`: `ios.usesAppleSignIn: true` (already set); rebuild the iOS app after changing it.
- Backend: `APPLE_MOBILE_CLIENT_ID=net.sazai.app` (the bundle ID, used as the token audience).
- App env: `EXPO_PUBLIC_APPLE_SIGN_IN=true` (currently `false` in `eas.json`).
- Test on a real device or simulator signed in to an Apple ID; Expo Go cannot use the production bundle ID.

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Google "Custom scheme URIs are not allowed" | Old build still using the in-app id-token flow; ship the new JS build. |
| Browser shows 400 on `/auth/google/mobile` | `redirect_uri` not in `GOOGLE_MOBILE_REDIRECT_URIS`, or `GOOGLE_CLIENT_ID` empty. |
| App does not reopen after Google | Scheme `sazai` missing in the installed build, or the return URL differs from `GOOGLE_RETURN_URL` in `SocialButtons.tsx`. |
| Exchange returns 422 | Code expired (60 s), already used, or malformed. Retry sign-in. |
| Apple button missing | Not iOS, or `EXPO_PUBLIC_APPLE_SIGN_IN` is not `true`. |
| Apple 422 `identity_token` | `APPLE_MOBILE_CLIENT_ID` does not match the app's bundle ID, or the nonce was reused. |
