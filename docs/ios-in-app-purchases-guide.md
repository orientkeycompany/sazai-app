# iOS in-app purchases (App Store) from step 0 to 100

This is the one guide to follow, in order, to sell Saz AI plans and AI-reply packs on iPhone with Apple's In-App Purchase. It covers Apple's portals, the Laravel backend, the app, Xcode, testing and App Review. Every name, id and price below was read from the code on 2026-12-17.

Related docs (this guide replaces their setup parts):
- `docs/testflight-guide.md`: how to get a build onto a real iPhone, where Sandbox purchases work.
- `docs/billing-iap.md` in this app: how the screen behaves.
- `docs/MOBILE-BILLING-SETUP.md` in the backend: it still describes a Flutter client, so ignore the Flutter parts.

Rule that never changes: **the backend grants the plan, never the app.** The app only sends Apple's signed receipt to the backend, and the backend checks it.

---

## iPhone pays with Apple, Android pays with Stripe (checked in the code on 2026-12-18)

The split is already built. You don't need to write any code for it.

| | iPhone (iOS) | Android |
| --- | --- | --- |
| Hook the screen uses | `useStoreBilling.ios.ts` (`available: true`) | `useStoreBilling.ts` (an empty stub, `available: false`) |
| Choose a plan | Apple purchase sheet (expo-iap), then `POST settings/billing/apple/verify` | `POST settings/billing/checkout` or `change-plan`, then Stripe Checkout opens in the in-app browser |
| Buy an AI-reply pack | Apple consumable, verified the same way | Stripe Checkout for the pack |
| Restore | "Restore purchases" button (`apple/restore`) | Not needed |
| Payment method, invoices | Apple ("Manage in App Store" link) | Stripe portal ("Manage payment") and invoice list |
| Cancel or resume | In the App Store subscriptions page | In the app (`cancel` / `resume` endpoints) |

How the platform is chosen: React Native loads `useStoreBilling.ios.ts` on iPhone and `useStoreBilling.ts` everywhere else. `BillingScreen.tsx` reads `store.available`:
- If it is true, buying goes through `store.buyPlan` or `store.buyPack` (Apple).
- If it is false, buying goes through the Stripe mutations.

**Double-billing guard** (`billingBlock` in `storeBilling.ts`):
- A workspace billed by Stripe that is opened on an iPhone shows "manage on the web" and no buy buttons.
- A workspace billed by Apple that is opened on Android shows "manage in the App Store" and no buy buttons.

**App Review guard (added 2026-12-18):** the Stripe "Manage payment" button is now hidden on iPhone. It opened an external payment page, which App Review can reject under guideline 3.1.1.

**Android setup** lives in `docs/billing-iap.md`:
- backend `STRIPE_KEY`, `STRIPE_SECRET` and `STRIPE_WEBHOOK_SECRET`;
- the plan sync command;
- test card `4242 4242 4242 4242`.

**Google Play policy note:** Google Play normally requires Google Play Billing for digital subscriptions. Paying through Stripe inside the Android app is allowed only under specific programs or regions (for example, user-choice billing). If the app is distributed on Google Play, confirm your eligibility before release. The other option is to send Android users to the website to pay.

---

## The whole picture in 60 seconds

```
iPhone app --buy--> Apple (StoreKit 2) --signed transaction (JWS)--> app
app --POST /api/mobile/v1/settings/billing/apple/verify--> Laravel backend
backend checks Apple's signature, bundle id and product, then sets the workspace plan
app --finishTransaction--> Apple      (only after the backend said OK)

later: Apple --POST /api/webhooks/apple/app-store--> backend   (renewals, expiry, refunds)
```

What you must create, and where:

| Where | What |
| --- | --- |
| Apple Developer portal | App ID with the In-App Purchase capability |
| App Store Connect | Agreements, 6 subscriptions + 1 consumable, server notification URL, sandbox testers |
| Backend | `.env` values, database migration, a public HTTPS URL for Apple's webhook |
| App / Xcode | Nothing to code (already built). Signing, capability, a real build on a device |

---

## Phase 0: Before you start (10 minutes)

- [ ] You are enrolled in the **Apple Developer Program** (paid) and can sign in at developer.apple.com and appstoreconnect.apple.com.
- [ ] Your role is **Account Holder** or **Admin**. Only they can accept agreements and set up banking.
- [ ] A Mac with **Xcode** (current release) and a **real iPhone** with a cable. Sandbox purchases are most reliable on a real device.
- [ ] The backend is deployed on a public **HTTPS** URL (production `https://sazai.net`). Apple cannot call `localhost`.
- [ ] You know the bundle id: **`net.sazai.app`** (from `app.json`). The widget extension is **`net.sazai.app.widgets`**. Do not change these after you create products.

---

## Phase 1: Apple Developer portal (App ID)

developer.apple.com, Certificates, Identifiers & Profiles, Identifiers.

1. Open (or create) the App ID **`net.sazai.app`** (type: App).
2. Under Capabilities, make sure these are ticked. They match what the project already uses:
   - **In-App Purchase** (needed for this guide)
   - **Push Notifications** (needed for the notification guide)
   - **Sign in with Apple**
   - **App Groups**, with the group **`group.net.sazai.app`** (the home-screen widget uses it)
3. Save. If you change capabilities, Xcode signing refreshes the provisioning profile by itself.
4. Open (or create) the App ID **`net.sazai.app.widgets`** and give it the **App Groups** capability with the same group.

Note: the In-App Purchase capability adds **no entry** to the app's `.entitlements` file. Do not look for one.

---

## Phase 2: App Store Connect, agreements and the app record

appstoreconnect.apple.com.

1. **Business, Agreements**: accept the **Paid Apps** agreement, then complete **Tax** and **Banking**. Until the status is *Active*, products load as empty in the app. This is the most common blocker.
2. **Apps**: make sure an app exists for bundle id `net.sazai.app`. If not, create it (New App, iOS, bundle id from the list).

---

## Phase 3: Create the products (exact ids)

App Store Connect, your app, **Monetization**.

The ids come from `config/apple_iap.php` in the backend. **They must match to the letter**, or the backend answers "Unrecognized App Store product".

### 3a. One subscription group

Create a group named for example **Saz AI Plans**. Put all six subscriptions inside it, so a user can only hold one plan at a time and upgrades or downgrades work.

| Plan | Interval | Product ID | Monthly price in your system |
| --- | --- | --- | --- |
| Starter | Monthly | `net.sazai.plan.starter.monthly` | $19 (`config/plans.php`) |
| Starter | Yearly | `net.sazai.plan.starter.yearly` | you decide (see note) |
| Growth | Monthly | `net.sazai.plan.growth.monthly` | $49 |
| Growth | Yearly | `net.sazai.plan.growth.yearly` | you decide |
| Enterprise | Monthly | `net.sazai.plan.enterprise.monthly` | $149 |
| Enterprise | Yearly | `net.sazai.plan.enterprise.yearly` | you decide |

Notes:
- The backend config only defines **monthly** prices. Yearly prices are yours to choose (for example 10 months' price). Decide before you create the products, because a subscription's price is set in App Store Connect, not in the code.
- Apple takes a cut (15% or 30%). Android pays through Stripe, so the same plan can cost you different net amounts. Price iOS accordingly if you want equal net income.
- Set the **subscription duration** to match: 1 Month or 1 Year.
- Give every subscription a **level** inside the group: Enterprise above Growth above Starter. Apple uses the levels to decide what is an upgrade or a downgrade.

### 3b. One consumable

| Item | Type | Product ID | Reference price |
| --- | --- | --- | --- |
| 500 extra AI replies | **Consumable** | `net.sazai.credits.500` | $15 (`config/credit_packs.php`) |

Apple only allows fixed **price points**. If $15.00 is not offered, pick the closest one (often $14.99).

### 3c. For each product, fill in

- **Reference name** (internal) and **Product ID** (cannot be changed later).
- **Price** for all territories (start with a base country, Apple converts the rest).
- **Localization**: display name and description in at least English. Add Arabic and Sorani Kurdish if you want them shown, one entry per language.
- **Review screenshot** (a screenshot of the Billing screen showing the product) and optional review notes.
- The product status must reach **Ready to Submit**. A status of **Missing Metadata** is why a product does not load in the app.

Important: the **first** subscriptions you create must be attached to an app version and submitted for review together with it (Phase 9). Sandbox testing works earlier, once the status is *Ready to Submit*.

---

## Phase 4: Apple keys and the server notification URL

### 4a. In-App Purchase key (.p8)

App Store Connect, **Users and Access, Integrations, In-App Purchase**, generate a key. Download the `.p8` **once** (Apple will not show it again) and note the **Issuer ID** and the **Key ID**.

> **Today's backend code does not use this key.** `apple_iap.issuer_id`, `key_id`, `private_key` and `environment` are defined in `config/apple_iap.php` but not read anywhere. The backend checks purchases **offline**: it validates Apple's signature chain against Apple's pinned root certificates and compares the bundle id. So purchases work without the key. Keep the key safe and put it in `.env` anyway, because you will need it the day you add App Store Server API calls (look up a transaction, refresh status, send test notifications).

### 4b. Server Notifications V2 (renewals, expiry, refunds)

App Store Connect, your app, **General, App Information, App Store Server Notifications**:

- **Production Server URL**: `https://sazai.net/api/webhooks/apple/app-store`
- **Sandbox Server URL**: the same URL (or a staging URL) so test purchases also reach the backend
- **Version**: Version 2

What the backend does with each notification (from `AppleAppStoreWebhookController`):

| Apple notification | Backend status | Effect |
| --- | --- | --- |
| `SUBSCRIBED`, `DID_RENEW` | active | plan set to the product's plan |
| `DID_CHANGE_RENEWAL_STATUS` with `AUTO_RENEW_DISABLED` | grace_period | still has access until `expires_at` |
| `DID_CHANGE_RENEWAL_STATUS` (other) | active | |
| `EXPIRED` | expired | plan expiry handling runs |
| `REFUND` | refunded | access ends |
| `REVOKE` | revoked | access ends |
| anything else | unchanged | |

---

## Phase 5: Backend

Repo: the Laravel project (`sazai`).

1. **Pull the code** that contains the Apple IAP controller, `AppleAppStoreVerifier`, `LiveAppleAppStoreVerifier` and the webhook controller (already in your repo).
2. **Run the migration** (creates `apple_subscriptions` and `apple_transactions`):
   ```bash
   php artisan migrate
   ```
   The migration is `2026_12_09_160000_create_apple_iap_tables`.
3. **Set `.env`**:
   ```env
   APPLE_IAP_BUNDLE_ID=net.sazai.app
   APPLE_IAP_ENVIRONMENT=Production
   APPLE_IAP_ISSUER_ID=<issuer id from step 4a>
   APPLE_IAP_KEY_ID=<key id from step 4a>
   APPLE_IAP_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
   # Only if your product ids differ from the defaults:
   APPLE_IAP_PRODUCT_STARTER_MONTH=net.sazai.plan.starter.monthly
   APPLE_IAP_PRODUCT_STARTER_YEAR=net.sazai.plan.starter.yearly
   APPLE_IAP_PRODUCT_GROWTH_MONTH=net.sazai.plan.growth.monthly
   APPLE_IAP_PRODUCT_GROWTH_YEAR=net.sazai.plan.growth.yearly
   APPLE_IAP_PRODUCT_ENTERPRISE_MONTH=net.sazai.plan.enterprise.monthly
   APPLE_IAP_PRODUCT_ENTERPRISE_YEAR=net.sazai.plan.enterprise.yearly
   APPLE_IAP_PRODUCT_CREDIT_PACK_500=net.sazai.credits.500
   ```
   `APPLE_IAP_BUNDLE_ID` **is** used: a transaction signed for a different bundle id is rejected. Keep the `.p8` out of git.
4. **Clear caches** after editing `.env` on a server: `php artisan config:clear` (or `config:cache` again).
5. **Make sure the webhook URL is reachable** from the internet and not blocked by a login or a firewall. The route is `POST api/webhooks/apple/app-store`.
6. **Run the backend tests** for this feature:
   ```bash
   php artisan test --filter=BillingAppleIapApiTest
   ```

What the backend checks on `POST /api/mobile/v1/settings/billing/apple/verify` (limit 15 per minute per user):

1. The signed transaction is genuine (Apple signature chain to the pinned Apple Root CA).
2. The bundle id equals `APPLE_IAP_BUNDLE_ID`.
3. The transaction was not refunded or revoked.
4. The product id is one of the configured ids (otherwise 422 "Unrecognized App Store product").
5. **Subscriptions**: stored by `original_transaction_id`. If that subscription already belongs to another workspace, it is refused (422 "belongs to another workspace"). The workspace `plan` is updated only while status is active.
6. **Credit packs**: stored once per `transaction_id` (safe to call twice), then 500 permanent reply credits are added.
7. The response is the updated billing payload, so the app screen refreshes at once.

`POST .../apple/restore` re-links the subscriptions found on the device (up to 20) to the current workspace.

**Sandbox and production share the same endpoint.** The backend stores each transaction's own environment and accepts both. That is required, because Apple's App Review tests with Sandbox against your production server.

---

## Phase 6: The app (what is already done, and what you do)

Already implemented, nothing to write:

- `expo-iap` is installed and listed under `plugins` in `app.json`.
- `src/features/settings/useStoreBilling.ios.ts`: connects to StoreKit, loads the product ids the backend sends with the plans, shows Apple's local price, starts the purchase, sends the signed transaction to the backend, and calls `finishTransaction` **only after** the backend accepted it. If verification fails, the transaction stays unfinished and StoreKit replays it on the next launch.
- `useStoreBilling.ts` is an empty stub for Android and web. `BillingScreen.tsx` chooses the right one.
- `src/data/api/settingsApi.ts` has `appleVerify` and `appleRestore`.
- Rules in the screen prevent double billing (a Stripe workspace shows a note on iPhone, an Apple workspace shows a note on Android).

The screen only shows a plan or pack on iPhone if the backend returns an Apple product id for it. The app does not hard-code any product id.

**What you do:** sign the app and run it on a real iPhone (next phase).

---

## Phase 7: Xcode (signing, capability, first run)

The `ios/` folder is **generated and git-ignored**. Do capability and signing work through Xcode for your local builds, and put anything that must survive a clean rebuild into `app.json` (the plugins already do this).

1. Install dependencies, then open the workspace (not the `.xcodeproj`):
   ```bash
   cd ~/Desktop/sazai-app
   npm install
   open ios/SazAI.xcworkspace
   ```
2. In Xcode choose the target **SazAI** (blue project icon, then Targets), tab **Signing & Capabilities**.
3. Tick **Automatically manage signing** and choose your **Team**. The bundle identifier must read `net.sazai.app`.
4. Click **+ Capability** and add **In-App Purchase** if it is not listed. (It is only a switch for the App ID, it writes no entitlement.) While here, confirm **Push Notifications**, **Sign in with Apple** and **App Groups** are present.
5. Do the same for the widget target (`ExpoWidgetsTarget`, bundle id `net.sazai.app.widgets`): choose the Team, and keep **App Groups** with `group.net.sazai.app`.
6. Connect the iPhone, trust the computer, and pick it as the run destination. On the phone, turn on **Settings, Privacy & Security, Developer Mode** (it asks to restart).
7. Start Metro (see `docs/setup-and-release.md` for the env file to use):
   ```bash
   npx expo start --dev-client
   ```
8. Press the Run button in Xcode (or run `npx expo run:ios --device`). The first build takes a few minutes.
9. After you change native config (`app.json` plugins, capabilities), rebuild the native app. A JavaScript reload is not enough.

In-app purchase does **not** work in Expo Go. You need this real build.

---

## Phase 8: Test, in three levels

### Level 1: Xcode StoreKit file (looks only)

Useful to see prices and the Apple sheet quickly without App Store Connect.

1. In Xcode: File, New, File, **StoreKit Configuration File**. Add the six subscriptions and the consumable with the product ids from Phase 3.
2. Edit Scheme, Run, Options, **StoreKit Configuration**: choose that file.
3. Run on the simulator or the device.

**Limit:** Xcode signs these test transactions with a local certificate, not Apple's. The backend (correctly) rejects them with 422 "Apple purchase verification failed". So this level proves the UI only, never the backend flow.

### Level 2: Sandbox against the real backend (the real test)

1. App Store Connect, **Users and Access, Sandbox, Test Accounts**: create a **Sandbox Apple Account** with an email you control that is **not** an existing Apple ID.
2. On the iPhone: **Settings, Developer, Sandbox Apple Account**, sign in with it. (Do not sign into the normal App Store with it.)
3. Run the dev build, sign in as a **workspace owner**, open **Settings, Subscription**.
4. **Buy a plan.** Expect: Apple's sheet marked "[Environment: Sandbox]", then "Purchase complete", and the plan badge changes at once.
5. **Buy the 500 replies pack twice.** Expect +500 credits each time.
6. **Restore:** delete the app, reinstall, sign in, press **Restore purchases**. Expect the plan back.
7. **Failure replay:** buy, then switch on airplane mode right after Apple's sheet closes, close the app, turn the network on, reopen. Expect the purchase to complete by itself.
8. **Renewals are accelerated in Sandbox:** a monthly subscription renews about every **5 minutes** and a yearly one about every **hour**, for at most 6 renewals, then it expires. Watch the backend for `DID_RENEW` and then `EXPIRED`.
9. Check the backend after each step:
   - Tables `apple_subscriptions` and `apple_transactions` have the new rows.
   - `audit_logs` has `billing.apple_subscription_verified`, `billing.apple_credits_purchased` and later `billing.apple_webhook_did_renew`.
   - The webhook route logs no 403.

### Level 3: TestFlight

Purchases in TestFlight also use the Sandbox. Test on a build that is signed for distribution (see Phase 9) so you test the real binary.

---

## Phase 9: Ship and pass App Review

1. **Build for the store.** The EAS `production` profile in `eas.json` builds an App Store binary (it also bundles the widget extension):
   ```bash
   eas build --platform ios --profile production
   eas submit --platform ios --profile production
   ```
   Or archive from Xcode (Product, Archive, Distribute App). The `aps-environment` entitlement switches from `development` to `production` automatically for store builds.
2. In App Store Connect, open the **new app version** and, under **In-App Purchases and Subscriptions**, **attach all seven products** to it. The first time you submit subscriptions, they must travel with an app version.
3. **Review notes** (important). Tell the reviewer: sign in with a demo account, where the subscription screen is (Settings, Subscription), and that purchases use Apple's In-App Purchase. Give them a working demo login.
4. **Policy:** digital subscriptions sold inside an iOS app must use In-App Purchase. The iOS app must not show Stripe or other payment links. The app already hides them on iPhone.
5. **Required links:** subscription screens normally need visible **Terms of Use** and **Privacy Policy** links and the price and period. Check the Billing screen shows them, and fill the App Privacy and the metadata URLs.
6. Press **Submit for Review**. Apple tests with Sandbox against your **production** backend, so keep `https://sazai.net` up and its webhook route open.

---

## Go-live checklist

- [ ] Paid Apps agreement, tax and banking are *Active*
- [ ] Seven products exist with the exact ids, all *Ready to Submit* or approved
- [ ] Production and Sandbox notification URLs set to `https://sazai.net/api/webhooks/apple/app-store`, Version 2
- [ ] Backend `.env` has the bundle id, and the migration is applied
- [ ] A Sandbox purchase made a plan appear, a pack added 500 credits, restore works
- [ ] The webhook updated a renewal and an expiry
- [ ] The release build is signed for distribution and the seven products are attached to the version
- [ ] Review notes and a demo account are filled in

---

## Things this audit found that you should know

1. **The `.p8` key and `APPLE_IAP_ENVIRONMENT` are not read by the backend today.** Purchases work without them (see 4a).
2. **No handling for failed renewals.** `DID_FAIL_TO_RENEW` (billing retry) is not mapped, so a user whose card fails keeps the old status until Apple sends `EXPIRED`. That is usually acceptable, but decide whether you want a "payment problem" state.
3. **"grace_period" really means "will not renew, still paid until the end date".** The code uses that name for `AUTO_RENEW_DISABLED`. Access continues until `expires_at`, which is what you want, but the name can mislead in reports.
4. **Stripe checkout is not blocked server-side for iOS.** The app hides it, but a modified client could call the Stripe endpoints. Add a platform check if Apple's review ever asks.
5. **Yearly prices are not defined in `config/plans.php`**, only monthly. Decide yearly prices in App Store Connect first.
6. **Build profile for sandbox testing:** use `eas build --platform ios --profile preview` (internal, ad hoc), or the local Xcode run in Phase 7. `docs/billing-iap.md` now says the same; there is no `development` profile because the project does not use `expo-dev-client`.
7. **The older backend billing doc is for a Flutter app.** Use this guide for the React Native app.

Not verified: I could not run a real Sandbox purchase from this Mac (it needs your Apple account and a real device), so Phases 3 to 9 follow Apple's documented process plus this project's code, not a recorded run. Apple's menu names change now and then, so a label may differ slightly.

---

## When something goes wrong

| Symptom | Most likely cause | Fix |
| --- | --- | --- |
| Plans show no price or no buy button on iPhone | Paid Apps agreement not active, product *Missing Metadata*, or product id typo | Phase 2 and 3; compare ids with `config/apple_iap.php` |
| "Store unavailable" toast | Running in Expo Go or on the simulator without a StoreKit file | Use a real build on a device |
| Apple sheet works, then 422 "Apple purchase verification failed" | A Level 1 (Xcode file) transaction, or the bundle id differs from `APPLE_IAP_BUNDLE_ID` | Use Sandbox (Level 2); fix `.env` |
| 422 "Unrecognized App Store product" | Product id in App Store Connect differs from the backend | Make them identical |
| 422 "...belongs to another workspace" | The same Apple ID already paid for a different workspace | Expected protection; restore from the original workspace |
| Plan does not change after paying | Backend unreachable; the transaction stays unfinished and replays next launch | Check the API URL and logs |
| Renewals or refunds never arrive | Webhook URL wrong, blocked, or not Version 2 | Check the URL in Phase 4b and the server logs for 403 |
| Sandbox purchase asks for a real password | Signed into the normal App Store with the sandbox account | Sign in under Settings, Developer, Sandbox Apple Account |
| Works for you, not for the reviewer | Products not attached to the submitted version | Phase 9 step 2 |

## Quick reference

- App: `useStoreBilling.ios.ts`, `storeBilling.ts`, `BillingScreen.tsx`, `settingsApi.ts` (`appleVerify`, `appleRestore`)
- Backend: `Mobile/Api/V1/Settings/BillingController` (`appleVerify`, `appleRestore`), `Services/Billing/LiveAppleAppStoreVerifier`, `Webhooks/AppleAppStoreWebhookController`, `config/apple_iap.php`, models `AppleSubscription` and `AppleTransaction`
- Endpoints: `POST /api/mobile/v1/settings/billing/apple/verify`, `POST /api/mobile/v1/settings/billing/apple/restore`, `POST /api/webhooks/apple/app-store`
- Ids: bundle `net.sazai.app`, widget `net.sazai.app.widgets`, app group `group.net.sazai.app`
- Test commands: `npm test` (app), `php artisan test --filter=BillingAppleIapApiTest` (backend)
