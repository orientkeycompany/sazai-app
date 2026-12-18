# Billing: App Store on iPhone, Stripe on Android

> Setting this up for the first time? Follow the step-by-step guide in [ios-in-app-purchases-guide.md](ios-in-app-purchases-guide.md). This page explains how the screen behaves.

iPhone buys through the App Store (StoreKit 2). Android (and web) buys through Stripe Checkout in a browser. The Laravel backend verifies App Store purchases and owns the plan; the app never grants access by itself.

## How it works

| | iPhone | Android |
|---|---|---|
| Subscribe / change plan | StoreKit subscription, verified by `POST settings/billing/apple/verify` | `POST settings/billing/checkout` or `change-plan`, opens Stripe Checkout |
| Buy reply credits | StoreKit consumable, verified by `apple/verify` | `POST settings/billing/checkout-credit-pack` |
| Cancel / resume | Apple subscriptions screen (link) | `cancel` / `resume` endpoints |
| Payment method, invoices | Apple handles it | Stripe portal and invoices |
| Restore | "Restore purchases" button, `POST apple/restore` | not needed |

Rules the screen enforces (`BillingScreen.tsx`, `billingBlock` in `storeBilling.ts`):
- Workspace billed by **Stripe** and viewed on iPhone: plan buttons hidden, note says to manage on the web (prevents double billing).
- Workspace billed by **Apple** and viewed on Android: plan buttons hidden, note says to manage in the App Store (Stripe would create a second subscription).
- iPhone hides a plan or pack when the backend has no App Store product id for it.

## Purchase flow (iPhone)

1. Screen loads `GET settings/billing`. Each plan carries `apple_product_ids {month, year}`, each pack `apple_product_id`.
2. `useStoreBilling.ios.ts` connects to StoreKit, loads those products, and shows the localized App Store price.
3. User confirms, `requestPurchase` opens the Apple sheet.
4. `onPurchaseSuccess` sends `purchase.purchaseToken` (the signed JWS transaction) to `apple/verify`.
5. Only after the backend accepts it, `finishTransaction` runs (`isConsumable: true` for packs). If verify fails, the transaction is not finished, so StoreKit replays it on the next launch and it settles then.
6. The verified billing payload replaces the cached billing query, so the plan updates at once.

Only purchases the user started show toasts. Recovered ones settle silently.

## Files

App (`SazAi-App-v2`):
- `src/features/settings/useStoreBilling.ios.ts` real StoreKit hook (Metro loads it on iOS only)
- `src/features/settings/useStoreBilling.ts` no-op stub for Android and web
- `src/features/settings/storeBilling.ts` shared types and pure helpers
- `src/features/settings/BillingScreen.tsx` picks the path per platform
- `src/data/api/settingsApi.ts` `appleVerify`, `appleRestore`
- `src/data/models/settings.ts` Apple product ids on plans and packs
- `app.json` has the `expo-iap` config plugin
- Tests: `src/features/settings/__tests__/storeBilling.test.ts`, `settingsApi.test.ts`

Backend (`saz-ai`, already built): `Mobile/Api/V1/Settings/BillingController` (`appleVerify`, `appleRestore`), `AppleAppStoreVerifier`, `LiveAppleAppStoreVerifier`, `AppleAppStoreWebhookController` at `POST api/webhooks/apple/app-store` (renewals, refunds), config `config/apple_iap.php`.

## Setup checklist (do once, then test)

**App Store Connect**
1. Agreements, Tax and Banking: accept the Paid Apps agreement.
2. Create one subscription group, with a subscription per plan and interval. Product ids must match `config/apple_iap.php`:
   `net.sazai.plan.{starter|growth|enterprise}.{monthly|yearly}`.
3. Create a **consumable** in-app purchase `net.sazai.credits.500`.
4. Fill pricing, localization and review screenshot for each product.
5. Keys: create an In-App Purchase key (Users and Access, Integrations). Note the Issuer ID, Key ID and download the `.p8`.
6. App Store Server Notifications V2: set the production and sandbox URL to `https://sazai.net/api/webhooks/apple/app-store`.

**Backend `.env`**
```
APPLE_IAP_ISSUER_ID=
APPLE_IAP_KEY_ID=
APPLE_IAP_PRIVATE_KEY=      # contents of the .p8
APPLE_IAP_BUNDLE_ID=net.sazai.app
APPLE_IAP_ENVIRONMENT=Sandbox   # Production for release
```
Override a product id with `APPLE_IAP_PRODUCT_<PLAN>_<MONTH|YEAR>` and `APPLE_IAP_PRODUCT_CREDIT_PACK_500` if you name them differently.

**Stripe (Android)**: set `STRIPE_KEY`, `STRIPE_SECRET`, `STRIPE_WEBHOOK_SECRET`, then run the Stripe plan sync command (`StripeSyncPlansCommand`) so plans have price ids.

**App build**
1. In-app purchase does not run in Expo Go. Make an internal build: `eas build --platform ios --profile preview`. Internal (ad hoc) builds buy from the App Store sandbox, so no real money moves. (There is no `development` profile: the project does not use `expo-dev-client`.)
2. The `expo-iap` plugin changes native code, so rebuild after pulling this change.
3. Enable the In-App Purchase capability on the App ID (EAS usually does it).

## How to test

iPhone (sandbox):
1. Set `APPLE_IAP_ENVIRONMENT=Sandbox`. Create a Sandbox Apple Account in App Store Connect (Users and Access, Sandbox).
2. On a real device, sign in under Settings, Developer, Sandbox Apple Account. Open the dev build, Settings, Subscription.
3. Buy a plan. Expect the Apple sheet, then "Purchase complete" and the plan badge updates.
4. Buy the reply pack. Expect credits balance up by 500. Buy it twice to confirm a consumable can repeat.
5. Delete and reinstall, press "Restore purchases". Expect the plan back.
6. Cancel in Apple subscriptions, wait for the sandbox renewal window, confirm the webhook updates status.
7. Kill the app mid-verify (airplane mode right after paying), reopen. Expect the purchase to settle on launch.

Android (Stripe test mode):
1. Use Stripe test keys. Choose a plan, pay with `4242 4242 4242 4242`. Expect checkout in the in-app browser, then plan active after the webhook.
2. Change plan, cancel, resume, open invoices and the payment portal.

Cross-checks: a Stripe workspace on iPhone and an Apple workspace on Android must show the note and no plan buttons.

Automated: `npm run typecheck`, `npm test` (app), `php artisan test --filter=BillingAppleIapApiTest` (backend).

## Known limits

- StoreKit is only exercised on a real device or simulator with a dev build. The unit tests cover the helpers and API calls, not the native sheet.
- Backend does not reject Stripe checkout from iOS. The app blocks it, but a modified client could still call it. Add a platform check server-side if App Review or policy requires it.
- Apple rules require In-App Purchase for digital subscriptions sold inside an iOS app. Keep the Stripe path out of the iOS UI.
- If Android's first build fails on Kotlin version, set `kotlinVersion` to `2.2.0` through `expo-build-properties`.
