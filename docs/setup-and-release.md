# Saz AI app: setup, build, release and update (0 to 100)

Mobile app: React Native + Expo (SDK 58), Expo Router, TypeScript. Talks to the Laravel backend (`saz-ai` repo) at `/api/mobile/v1/*`.

| Item | Value |
| --- | --- |
| App name / slug | Saz AI / `saz-ai` |
| Android package, iOS bundle ID | `net.sazai.app` |
| Deep-link scheme | `sazai` |
| Production API | `https://sazai.net` |
| Expo account | `orientkeycompanyy` (project ID `7ab7f8e4-b7b0-462b-a86c-ba745ea8eefc`) |

Related docs: [social-login.md](social-login.md) (Google/Apple), [billing-iap.md](billing-iap.md) (in-app purchases).

---

## 1. Local development

Prerequisites: Node LTS, npm, Git, Android Studio (emulator) or a phone, and the Laravel backend running.

```powershell
npm install
copy .env.example .env.local
npx expo start
```

- `.env.local` is git-ignored. Never commit it.
- In dev, `EXPO_PUBLIC_API_BASE_URL=auto` and `EXPO_PUBLIC_REVERB_HOST=auto` resolve to your PC's LAN IP, so the phone and PC must be on the same Wi-Fi and Laravel must listen on all interfaces (`php artisan serve --host=0.0.0.0`).
- The app uses native modules (secure store, IAP, Apple auth), so use a **dev build**, not Expo Go, for those features:
  ```powershell
  npx expo run:android
  ```
- Clear the Metro cache when behaviour is strange: `npx expo start --clear`.

### Checks before every handoff
```powershell
npm run typecheck
npm test
```
If `npm test` crashes with out-of-memory in parallel, run `npx jest --runInBand`.

### Rules (from `AGENTS.md`)
- All user-facing text goes in `src/l10n/en.json`. Other languages only via the `localize` skill.
- No direct `fetch` in screens. Use `src/data/api/*` and TanStack Query hooks.
- Same skeleton loader for all loading states.
- Commits are made by hand. Conventional subject (`feat:`, `fix:`...), no AI mention.

---

## 2. Environment variables

App (public, baked into the build). Local: `.env.local`. Builds: the `env` block of each profile in `eas.json`.

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_APP_ENV` | `dev` or `prod` |
| `EXPO_PUBLIC_API_BASE_URL` | Backend origin (`https://sazai.net` in prod, `auto` in dev) |
| `EXPO_PUBLIC_PROD_API_URL` | Production fallback URL |
| `EXPO_PUBLIC_REVERB_HOST/PORT/SCHEME/APP_KEY` | Realtime (prod: `sazai.net`, `443`, `wss`) |
| `EXPO_PUBLIC_GOOGLE_SIGN_IN` | Show the Google button |
| `EXPO_PUBLIC_APPLE_SIGN_IN` | Show the Apple button (iOS only; Android never shows it). `true` in `eas.json` |

`EXPO_PUBLIC_GOOGLE_*_CLIENT_ID` are no longer used by the app.

Backend (`saz-ai/.env`), social login:

| Variable | Purpose |
| --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google WEB OAuth client |
| `GOOGLE_REDIRECT_URI` | `https://sazai.net/auth/google/callback` |
| `GOOGLE_MOBILE_REDIRECT_URIS` | Allowed app return URLs (default `sazai://oauth/callback`) |
| `APPLE_MOBILE_CLIENT_ID` | `net.sazai.app` (Apple token audience) |

---

## 3. One-time accounts and credentials

1. **Expo account**: use the company account `orientkeycompanyy`. Log in with `eas login`; check with `eas whoami`. Link the project once with `eas init`.
2. **Google Play Console**: developer account, app `net.sazai.app` created.
3. **Firebase / Google Cloud** (push notifications and the service account): `google-services.json` for Android.
   - Local file `./google-services.json` (git-ignored), or EAS file env var `GOOGLE_SERVICES_JSON` (used by `app.config.js`, wins over the file).
4. **Android keystore**: created and stored by EAS on first build (`eas credentials`). Back it up: losing it blocks updates to the Play listing.
5. **Play service account for `eas submit`**:
   - In the Google Cloud project that owns the key, enable the **Google Play Android Developer API** (`androidpublisher.googleapis.com`).
   - In Play Console > Users and permissions, invite the service account email and grant release access to the app.
   - Upload the JSON key to EAS: `eas credentials` > Android > production > Google Service Account Key.
6. **Apple** (iOS only): Apple Developer Program, App ID `net.sazai.app` with the Sign in with Apple capability, App Store Connect app record.

---

## 4. Builds (EAS)

Profiles in `eas.json`:

| Profile | Output | Use |
| --- | --- | --- |
| `preview` | APK, internal distribution | Install directly on a phone to test |
| `production` | AAB (app bundle), auto-increments version code | Upload to Google Play |

`appVersionSource` is `remote`: EAS stores and raises the version code, so you do not edit it by hand. `version` in `app.json` (currently `1.0.0`) is the user-visible version; change it for real releases.

```powershell
eas build --platform android --profile preview       # test APK
eas build --platform android --profile production    # Play bundle
eas build --platform ios --profile production        # iOS (needs Apple account)
```

Download the result from the build page on expo.dev, or scan its QR code for the APK.

---

## 5. Releasing to Google Play

Always deploy the backend first when the app depends on new API changes.

Automatic:
```powershell
eas submit --platform android --profile production --latest
```
It uploads to the `internal` track (set in `eas.json`).

Manual:
1. Download the `.aab` from the EAS build page.
2. Play Console > Testing > Internal testing > Create new release.
3. Upload the `.aab`, add release notes, Save > Review > Start rollout.

Test: open the internal-testing opt-in link on the phone with a tester Google account, install from Play Store.

Promote later: Internal testing > Promote release > Closed / Open testing > Production. A new app needs its store listing, content rating, data-safety form and privacy policy completed before production.

### Submit errors
| Error | Fix |
| --- | --- |
| 403 "Google Play Android Developer API has not been used in project N" | Enable the API for project N (link in the error), wait 2-5 min, rerun. |
| 403 "caller does not have permission" | Invite the service account in Play Console with release permission; wait a few minutes. |
| "Version code already used" | Rebuild with `production` (auto-increment), then submit the new build. |
| Submit says wrong key type | The uploaded file must be a service-account JSON key, not an OAuth client secret. |

---

## 6. Shipping an update

1. Change code, run `npm run typecheck` and `npm test`.
2. If the backend changed, deploy it first (`saz-ai`: migrate, `php artisan route:clear` or `route:cache`).
3. Bump `version` in `app.json` for user-visible releases.
4. `eas build --platform android --profile production`, then `eas submit ... --latest`.
5. Roll out in Play Console and verify on a phone.

JS-only changes can use `eas update` **only if** `expo-updates` and a channel are configured. They are not set up today, so every change needs a new build.

A native rebuild is always needed when you change `app.json` native settings (scheme, permissions, plugins, `usesAppleSignIn`) or add a native package.

---

## 7. Sign-in and login

- Email/password, 2FA, password reset: `src/features/auth/*` and `src/data/api/authApi.ts`.
- Google: browser flow through the backend with a one-time code. Apple: native iOS sheet. Details, env and troubleshooting: [social-login.md](social-login.md).
- Backend tests: `php artisan test tests/Feature/Auth tests/Feature/Mobile/Api` (in `saz-ai`).

---

## 8. Google Cloud Console setup (sign-in, API, push)

One Google account should own everything (use the company account, not a personal one).

1. **OAuth consent screen**: APIs & Services > OAuth consent screen. App name Saz AI, support email, authorised domain `sazai.net`, privacy-policy link. Publish to production when ready, otherwise only test users can sign in.
2. **WEB OAuth client** (Credentials > Create credentials > OAuth client ID > Web application):
   - Authorised redirect URI: `https://sazai.net/auth/google/callback` (the only one needed; the mobile flow reuses it).
   - Copy the client ID and secret into the backend `.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
   - No Android/iOS OAuth client is needed for the current flow.
3. **Google Play Android Developer API**: enable `androidpublisher.googleapis.com` in the project that owns the service-account key (needed by `eas submit`).
4. **Service account**: IAM & Admin > Service accounts. Create a key (JSON), upload it to EAS, and invite its email in Play Console (section 3).
5. **Firebase (push)**: add the Android app `net.sazai.app` in the Firebase project, download `google-services.json`, and provide it via `GOOGLE_SERVICES_JSON` (EAS file env var) or the local file. The backend sends pushes through FCM (`config/firebase.php`).

Note: the Expo account and the Google account can differ. They are independent; only the service-account key links EAS to Play.

---

## 9. Backend (`saz-ai`) deploy

Deploy before releasing an app version that needs new API behaviour.

```bash
git pull
composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan route:clear        # or route:cache
php artisan config:cache
php artisan horizon:terminate  # restart queue workers (supervisor starts them again)
```
Restart Reverb (realtime) if it is managed separately. Adjust to your server's process manager.

Mobile API: routes in `routes/mobile.php`, controllers in `app/Http/Controllers/Mobile/Api/V1`. Tests:
```bash
php artisan test tests/Feature/Auth tests/Feature/Mobile
```
Every mobile endpoint change needs its own test, and the suite must pass after the change.

---

## 10. Testing on a phone

| Goal | How |
| --- | --- |
| Quick local test | `eas build --platform android --profile preview`, install the APK |
| Same as store | Play Console internal-testing opt-in link, install from Play Store |
| Dev with hot reload | `npx expo run:android`, then `npx expo start` |
| iPhone (real device) | TestFlight: see `docs/testflight-guide.md` |

If the Play version is already installed and the APK refuses to install, uninstall one of them first (different signing keys).

What to test after each release: email login, Google login (account picker, then back in the app), registration, 2FA, inbox, push notification, plan/billing screen.

---

## 11. Project layout

| Path | Contents |
| --- | --- |
| `app/` | Expo Router routes (`(auth)`, `(app)`, `oauth/callback`) |
| `src/features/` | Screens and hooks per feature (auth, chat, settings, ...) |
| `src/data/api/` | API clients (`httpClient`, `authApi`, ...) and their tests |
| `src/data/models/` | Zod schemas and types |
| `src/components/ui/`, `src/components/app/` | Shared UI primitives and app chrome |
| `src/core/` | Config (`env.ts`), storage, push, motion, utils |
| `src/l10n/en.json` | Source of truth for all text (`ckb.json`, `ar.json` localised via the `localize` skill) |
| `docs/` | This guide, `social-login.md`, `billing-iap.md`, `plan/` |
| `eas.json`, `app.json`, `app.config.js` | Build profiles and Expo config |
| `.ai/rules/` | Agent rules, read before changing code |

---

## 12. Troubleshooting

| Problem | Fix |
| --- | --- |
| Phone cannot reach local API | Same Wi-Fi, Laravel on `0.0.0.0`, firewall allows port 8000, `EXPO_PUBLIC_API_BASE_URL=auto` |
| Google "Custom scheme URIs are not allowed" | Old build; ship a build that includes the new Google flow |
| Google opens but app does not return | Backend not deployed, or return URL not in `GOOGLE_MOBILE_REDIRECT_URIS` |
| `eas submit` 403 | See the table in section 5 |
| Wrong Expo account | `eas logout`, `eas login` with `orientkeycompanyy`, check `eas whoami` |
| Build fails on `google-services.json` | Set `GOOGLE_SERVICES_JSON` as an EAS file env var or add the local file |
| Jest crashes (out of memory) | `npx jest --runInBand` |
| Strange Metro errors | `npx expo start --clear` |
| Push not arriving | Check `google-services.json` matches `net.sazai.app` and the backend FCM credentials |

---

## 13. Release checklist

- [ ] Backend deployed and `.env` keys set
- [ ] `npm run typecheck` and `npm test` clean
- [ ] `version` bumped if needed
- [ ] `eas build --profile production` succeeded
- [ ] `eas submit` or manual upload done
- [ ] Installed from Play internal link; tested email login, Google login, inbox, push notification
- [ ] Changes committed by hand
