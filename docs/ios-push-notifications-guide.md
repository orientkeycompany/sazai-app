# iOS push notifications with Firebase (FCM)

This guide covers how to turn on Saz AI push notifications for iPhone through Firebase Cloud Messaging (FCM), and how to test them. Android already uses FCM, so after these steps both platforms go through one sender.

Decision (2026-12-17): both iOS and Android use Firebase. The backend sends only through FCM (`app/Services/Push/FcmPushSender.php`).

Related guides: `docs/testflight-guide.md` (putting a build on a real iPhone) and `docs/ios-in-app-purchases-guide.md` (it uses the same Apple Developer account).

---

## 1. Where you are today (checked in the code on 2026-12-18)

| Piece | State |
| --- | --- |
| Android | Works. `google-services.json` is in the project and `app.config.js` passes it to the build. `getDevicePushTokenAsync()` returns an FCM token there. |
| Backend sender | Ready. It uses FCM HTTP v1 with a Firebase service account. Jobs run on the `notifications` queue. |
| **iOS token** | **Wrong kind.** `src/core/push/push.ts` calls `getDevicePushTokenAsync()`, which returns a raw **APNs** token on iOS. FCM rejects it, and the backend then deletes it as invalid. |
| Firebase iOS file | `GoogleService-Info.plist` does not exist yet. |
| Firebase iOS library | Not installed. Nothing in the app can produce an FCM token on iOS. |
| Already built in the app | The permission prompt, the foreground banner and sound, tap routing (order, chat, ticket, knowledge), removing the token on sign-out, and a 60-second "I am active" ping that stops pushes while you use the app. |

**Summary:** iOS push needs four things:
1. Apple and Firebase console setup (sections 2 and 3)
2. A small app code change, which is **not applied yet** (section 4)
3. A native rebuild
4. Backend settings (section 5)

---

## 2. Apple Developer portal (once)

1. Go to developer.apple.com, then **Certificates, Identifiers & Profiles**, then **Identifiers**. Open **`net.sazai.app`**, tick **Push Notifications**, and save.
2. Go to **Keys** and press **+**. Name the key `SazAI APNs`, tick **Apple Push Notifications service (APNs)**, then register it.
3. **Download the `.p8` file.** Apple lets you download it only once. Write down:
   - the **Key ID** (10 characters);
   - your **Team ID** (under Membership details).
4. One APNs key works for development and production builds, and for all your apps. Keep it safe. Never commit it to git.

---

## 3. Firebase console (once)

Use the same Firebase project that Android already uses. Its `project_id` is in `google-services.json`.

1. Open console.firebase.google.com and select that project. Go to **Project settings**, then **General**, then **Add app**, then **iOS**.
2. Set **Bundle ID** to `net.sazai.app`. The other fields are optional.
3. **Download `GoogleService-Info.plist`** and put it in the app root, next to `google-services.json`:
   ```
   ~/Desktop/sazai-app/GoogleService-Info.plist
   ```
   The file is configuration, not a secret. You can commit it, like `google-services.json`, or upload it to EAS as a file environment variable. Section 4b supports both.
4. Go to **Project settings**, then **Cloud Messaging**, then **Apple app configuration**. Under **APNs Authentication Key**, press **Upload**:
   - the `.p8` file from section 2;
   - the **Key ID**;
   - the **Team ID**.

   This lets Firebase deliver to Apple. Without it, every iOS send fails.
5. Go to **Project settings**, then **Service accounts**. Check that the backend already has a service account JSON key; Android push uses the same one. If it doesn't, press **Generate new private key** and keep the JSON for section 5.

---

## 4. App code change (not applied yet, needs the plist first)

I did not install these packages, because the iOS build needs `GoogleService-Info.plist` and it is not in the project yet. Once the plist is in place, the steps below are the whole change. You can ask me to apply them.

### 4a. Install

```bash
npx expo install @react-native-firebase/app @react-native-firebase/messaging expo-build-properties
```

Firebase does not run in Expo Go. You need a real build: `npx expo run:ios --device`, or an EAS build.

### 4b. `app.config.js`: point iOS at the plist the same way Android does

```js
// EAS file env vars win; local files are the fallback.
module.exports = ({ config }) => ({
  ...config,
  ios: {
    ...config.ios,
    googleServicesFile: process.env.GOOGLE_SERVICE_INFO_PLIST ?? "./GoogleService-Info.plist",
  },
  android: {
    ...config.android,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? "./google-services.json",
  },
});
```

### 4c. `app.json`: plugins and background mode

1. Add the following to `expo.plugins`, next to the existing plugins. The React Native Firebase docs ask for `"dynamic"`, not `"static"`, with Expo.
   ```json
   "@react-native-firebase/app",
   ["expo-build-properties", { "ios": { "useFrameworks": "dynamic" } }]
   ```
2. Add the following to `expo.ios.infoPlist`. Merge it with the keys already there; don't replace them.
   ```json
   "UIBackgroundModes": ["remote-notification"]
   ```

`useFrameworks` changes how every iOS pod is linked. After the change, build once and check that sign-in, in-app purchases (expo-iap) and the home-screen widget still work.

### 4d. `src/core/push/push.ts`: get an FCM token on iOS

Only the token line changes. `expo-notifications` still handles the permission prompt, the foreground banner and tap routing.

```ts
import { getMessaging, getToken } from "@react-native-firebase/messaging";

// inside registerPush(), replace the getDevicePushTokenAsync() line:
const data =
  Platform.OS === "ios"
    ? await getToken(getMessaging()) // FCM token; Firebase maps it to the APNs token for you
    : (await Notifications.getDevicePushTokenAsync()).data; // already an FCM token on Android
```

Also delete the old "shortcut" comment above `registerPush`.

You don't need `registerDeviceForRemoteMessages()`, because Firebase registers with Apple automatically. `getToken` fails with `messaging/unregistered` if permission was denied. The existing `try/catch` already handles that case.

### 4e. Rebuild

A JavaScript reload is not enough. Rebuild the native app:

```bash
npx expo prebuild --clean --platform ios
npx expo run:ios --device
```

For TestFlight, see `docs/testflight-guide.md`.

---

## 5. Backend settings

The sender reads its credentials in this order (`FcmPushSender::resolveCredentials`):

1. **`FIREBASE_CREDENTIALS`**: either the service account JSON itself or a file path. A path can be relative to the project, for example `storage/firebase.json`. `GOOGLE_APPLICATION_CREDENTIALS` is accepted as a fallback.
   - `FIREBASE_PROJECT_ID` is optional and overrides the `project_id` in the JSON.
2. If that is empty: **`FCM_PROJECT_ID`**, **`FCM_CLIENT_EMAIL`** and **`FCM_PRIVATE_KEY`**.

```dotenv
FIREBASE_CREDENTIALS=storage/firebase.json
FIREBASE_PROJECT_ID=your-firebase-project-id
```

Then:

```bash
php artisan config:clear
```

**The queue worker must process the `notifications` queue.** A plain `php artisan queue:work` only runs `default`. Locally, run:

```bash
php artisan queue:work --queue=default,notifications
```

Production uses Horizon, which already has a supervisor for that queue.

The backend uses the same send path for iOS and Android, so there is no backend code to change.

---

## 6. Test (real iPhone only)

The iOS simulator does not receive FCM messages, so use a real iPhone. You can still test tap routing on the simulator (section 6d).

**Remember:** the backend does not push while you are using the app (the 60-second ping). Send the push, then put the app in the background or lock the phone.

### 6a. Does the token reach the backend?

1. Install the build on the iPhone, sign in and allow notifications.
2. Check the database:
   ```sql
   select user_id, platform, left(token, 16) as token_start, last_used_at
   from mobile_push_tokens order by id desc limit 5;
   ```
   You should see a row with `platform = ios`.
   - An FCM token is long (about 150 characters or more) and contains a `:`.
   - A 64-character hex string is still an APNs token: section 4 is not in that build.
3. The row must **still be there after the first push**. If it disappears, Firebase rejected the token (see section 7).

### 6b. Send a push

Use any of these:

| Way | How |
| --- | --- |
| In the app | **Settings**, then **Notification preferences**, then the test button. This sends a bell notification and a push. Press it, then lock the phone right away. |
| Artisan | `php artisan firebase:test --user_id=1 --category=orders`. It reports whether delivery worked. |
| API | `POST /api/mobile/v1/push-tokens/test`. It answers 503 if FCM is not configured, 404 if the user has no device, and 422 if Firebase rejected the token. |
| Firebase console | **Messaging**, then **New campaign**, then **Send test message**. Paste the token from 6a. This proves the Apple and Firebase setup without the backend. |

Expect a banner. **Tap it**, and check that the app opens the right screen.

### 6c. Check every state

| Case | Expected |
| --- | --- |
| App closed, push arrives, you tap it | The app opens on the right screen |
| App open in the foreground | No push from the backend (the active ping). A console test shows one banner |
| Signed out, then a push is sent | Nothing arrives, because the token was deleted at sign-out |
| Quiet hours on, or the category turned off | No push |
| TestFlight build | Works. Firebase picks Apple's production host by itself |

### 6d. Tap routing on the simulator (no Firebase needed)

Save this as `order.apns`:

```json
{
  "aps": { "alert": { "title": "Orders", "body": "New order #1042" }, "sound": "default" },
  "target_kind": "order",
  "target_id": "1042"
}
```

Then run:

```bash
xcrun simctl push booted net.sazai.app order.apns
```

This tests only the app side: the banner, the tap and the screen it opens. The app understands these `target_kind` values: `order`, `conversation`, `ticket`, `knowledge`.

---

## 7. When something goes wrong

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| The `mobile_push_tokens` row disappears after the first send | The token is still APNs (section 4 not in the build), or the APNs key is not uploaded to Firebase | Section 4, then rebuild. Section 3, step 4 |
| `firebase:test` or the API answers 503 | Backend credentials missing | Section 5, then `config:clear` |
| The send "succeeds" but nothing arrives | Queue worker not on `notifications`, the app is in the foreground, quiet hours, or the category is off | Section 5. Background the app |
| Third-party authentication error in the Firebase response | APNs key, Key ID or Team ID is wrong in the Firebase console | Upload the key again (section 3, step 4) |
| Build error about Firebase or frameworks | `useFrameworks` set to `static`, or the plist is missing | Section 4c. Put the plist in the app root |
| Works from Xcode, not from TestFlight | The APNs key was uploaded as a sandbox-only certificate | Use the `.p8` key, which works for both |
| No permission prompt | The user denied it earlier | iPhone **Settings**, then **Saz AI**, then **Notifications** |

## 8. Go-live checklist

- [ ] The App ID has Push Notifications turned on
- [ ] The APNs `.p8` key is uploaded to Firebase with the Key ID and Team ID
- [ ] `GoogleService-Info.plist` is in the build (local file or EAS file env var)
- [ ] The section 4 code change is applied, and the build was rebuilt
- [ ] Backend Firebase credentials are set, and Horizon processes `notifications`
- [ ] A TestFlight build on a real iPhone receives a push and opens the right screen when tapped
- [ ] Android still receives pushes after the change

## Quick reference

- **App:** `src/core/push/push.ts`, `app.config.js`, `app.json` (plugins, `infoPlist`)
- **Backend:**
  - `app/Services/Push/FcmPushSender.php`
  - `app/Notifications/Channels/MobilePushChannel.php`
  - `app/Jobs/SendMobilePushJob.php` (`notifications` queue)
  - `config/firebase.php`, `config/services.php` (`fcm`)
- **Endpoints:**
  - `POST /api/mobile/v1/push-tokens`
  - `POST /api/mobile/v1/push-tokens/test`
  - `POST /api/mobile/v1/settings/notifications/test`
- **Command:** `php artisan firebase:test --user_id= --category=`
