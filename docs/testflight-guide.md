# Run Saz AI on a real iPhone with TestFlight

This guide gets the app running on your own iPhone, installed through Apple's **TestFlight** app. It also covers how to invite other testers. Every name below was read from `app.json` and `eas.json` on 2026-12-18.

Related: `docs/setup-and-release.md` (accounts, Android, releases), `docs/ios-push-notifications-guide.md` and `docs/ios-in-app-purchases-guide.md`.

---

## The whole picture

```
eas build (production profile, on Expo's servers) --> signed .ipa
eas submit --> App Store Connect --> processing (5 to 30 min) --> TestFlight
TestFlight app on the iPhone --> Install --> Saz AI runs against https://sazai.net
```

| Fact | Value |
| --- | --- |
| Expo account / project | `orientkeycompanyy` / `saz-ai` (the `projectId` is in `app.json`) |
| App bundle ID | `net.sazai.app` |
| Widget bundle ID | `net.sazai.app.widgets` (needs its own signing, which EAS handles) |
| App group | `group.net.sazai.app` (shared by the app and the widget) |
| Build profile for TestFlight | **`production`**. `preview` uses `distribution: internal` (ad hoc), which **cannot** go to TestFlight |
| Server the build talks to | `https://sazai.net`, set in `production.env` in `eas.json`. EAS builds don't use your `.env.local` |
| Version | `version` in `app.json` (`1.0.0`). EAS raises the build number by itself (`appVersionSource: remote` and `autoIncrement`) |
| Export compliance | Already answered with `ITSAppUsesNonExemptEncryption: false`, so you don't get asked for each build |

---

## Step 1. Accounts (once)

1. **Apple Developer Program** (paid, 99 USD a year). Sign in at developer.apple.com with the Apple ID that will own the app. Write down the **Team ID**, shown under Membership details.
2. **Expo:** install the command-line tool and log in to the company account:
   ```bash
   npm install -g eas-cli
   eas login
   eas whoami
   ```
   `eas whoami` must print `orientkeycompanyy`, or an account that has access to it.

## Step 2. App IDs and capabilities (once)

At developer.apple.com, go to **Certificates, Identifiers & Profiles**, then **Identifiers**.

1. **`net.sazai.app`**: create it if it is missing (App IDs, then App). Tick the capabilities the app uses:
   - **App Groups**, then assign `group.net.sazai.app`
   - **Push Notifications** (see the push guide)
   - **Sign in with Apple** (the iPhone login screen offers it)

   In-App Purchase is on by default for every App ID.
2. **`net.sazai.app.widgets`**: the same, with **App Groups** assigned to `group.net.sazai.app`.
3. **App Groups**: check that `group.net.sazai.app` exists. If it doesn't, create it under Identifiers, then App Groups.

EAS can create these IDs for you during the first build. Creating them here first avoids a failed first build.

## Step 3. App Store Connect app record (once)

1. Go to appstoreconnect.apple.com, then **Apps**, then **+**, then **New App**.
2. Fill in the form:
   - **Platform:** iOS
   - **Name:** Saz AI. Names must be unique on the App Store; if it is taken, use something like "Saz AI Inbox".
   - **Primary language:** your choice
   - **Bundle ID:** `net.sazai.app`
   - **SKU:** any text, for example `sazai-ios`
   - **Access:** Full Access
3. Open the app, go to **App Information**, and copy the **Apple ID** number (about 10 digits). This is the `ascAppId`.

Optional: add an iOS block to `eas.json` so `eas submit` never asks which app to use.
```json
"submit": {
  "production": {
    "android": { "track": "internal" },
    "ios": { "ascAppId": "1234567890" }
  }
}
```

## Step 4. Build

From the app folder:

```bash
cd ~/Desktop/sazai-app
npm install
npm run typecheck && npm test
eas build --platform ios --profile production
```

Run the **first** iOS build in a terminal where you can answer EAS's questions:
- **Apple ID:** sign in when asked. EAS uses it once to create certificates.
- **Distribution certificate:** let EAS generate one.
- **Provisioning profiles:** let EAS create one for each target, the app and `ExpoWidgetsTarget`. Answer yes to each.

EAS stores them, so later builds ask nothing.

The build runs on Expo's servers and takes about 15 to 30 minutes. Follow it on expo.dev or in the terminal.

## Step 5. Send the build to TestFlight

```bash
eas submit --platform ios --profile production --latest
```

- **First time:** EAS asks you to log in to Apple or to create an **App Store Connect API key**. Let it create the key, and later submits run on their own.
- **Build and submit in one go:** `eas build --platform ios --profile production --auto-submit`.

Apple then processes the build, which takes 5 to 30 minutes. You get an email when it is ready. In App Store Connect, the **TestFlight** tab shows the build as **Ready to Submit** or **Ready to Test**.

If it shows **Missing Compliance**, answer "None of the algorithms mentioned above". The app only uses standard HTTPS.

## Step 6. Install on your iPhone

### Internal testing

For you and your team: up to 100 people, no Apple review.

1. **Add the testers to your team.** In App Store Connect, go to **Users and Access**. Each tester must be a team user with the role Developer, App Manager, Marketing or Admin. Add yourself if needed.
2. **Create a test group.** Go to the **TestFlight** tab, then **Internal Testing**, then **+**. Name the group (for example `Team`) and add the testers.
3. **Give the group the build.** Enable the build for the group, or tick **Enable automatic distribution**.
4. **Install on the iPhone.**
   - Install **TestFlight** from the App Store.
   - Sign in with the **same Apple ID** that was invited.
   - Open the invite email or the TestFlight app, and tap **Install**.
5. **Sign in.** Open Saz AI and sign in with a real account on `sazai.net`.

### External testing

For anyone with an email address or a public link: up to 10,000 people.

1. Go to **TestFlight**, then **External Testing**, then **+**. Create a group and add the build.
2. Fill in **Test Information**:
   - what to test;
   - a contact email;
   - a **demo account** the reviewer can sign in with.
3. Submit for **Beta App Review**. The first build usually takes under a day; later builds are faster.
4. Add tester emails, or turn on a **public link** and share it.

Builds expire after **90 days**, so ship a new one before then.

## Step 7. What to test on the device

These are things the simulator can't test:

| Area | How |
| --- | --- |
| Sign-in | Email; Google (the account picker, then back into the app); two-factor authentication |
| Push notifications | Allow the prompt, then follow section 6 of `docs/ios-push-notifications-guide.md`. Push needs the Firebase change first |
| In-app purchases | TestFlight uses Apple's **Sandbox**, so no real money moves. Buy a plan, then check the plan on the server. See Phase 8 of `docs/ios-in-app-purchases-guide.md` |
| Widget | Long-press the Home Screen, tap **+**, choose Saz AI and add the widget. Check the waiting chats and orders |
| Rotation and iPad | The app supports every iPad orientation |
| Real network | Wi-Fi off, mobile data, airplane mode, coming back online |

To report a bug from inside the TestFlight app, take a screenshot, then tap **Share Beta Feedback**. The report reaches App Store Connect with the device details. Crash logs show under **TestFlight**, then **Crashes**.

## Step 8. Ship a new build

1. Change the code, then run `npm run typecheck && npm test`.
2. Raise `version` in `app.json` (for example to `1.0.1`) only for a new public version. The build number goes up by itself.
3. Run `eas build --platform ios --profile production --auto-submit`.
4. Testers with automatic distribution get the build in TestFlight. Everyone else taps **Update**.

JavaScript-only changes could also ship with `eas update`, but only after EAS Update is set up. This project doesn't use it today, so a new build is the safe path.

---

## Before you invite outside testers or submit

- **Sign in with Apple:** turned on for iPhone builds (`EXPO_PUBLIC_APPLE_SIGN_IN` is `"true"` in `eas.json`). iPhone shows Apple, then Google; Android shows Google only. The server must have `APPLE_MOBILE_CLIENT_ID=net.sazai.app` in its `.env`, or the Apple button answers with an error. The App ID `net.sazai.app` needs the **Sign in with Apple** capability (Step 2).
- **Demo account:** reviewers need a working email and password for `sazai.net`, with a workspace that has data in it.
- **Purchases:** the reviewer must be able to see the plans with their prices. The products must be attached to the version (see Phase 9 of the purchase guide).
- **Local env file:** EAS builds ignore `.env.local`. If you pointed it at your local server, restore the production copy for your own local runs:
  ```bash
  cp ~/Desktop/sazai-app-env.prod.backup ~/Desktop/sazai-app/.env.local
  ```

## When something goes wrong

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| The build fails because the provisioning profile is missing App Groups or Push | The capability is not ticked on the App ID | Step 2. Then run `eas credentials`, go to iOS, remove the old profile, and build again |
| The build fails only for `ExpoWidgetsTarget` | The widget App ID or its profile is missing | Step 2, item 2. Run the build again in an interactive terminal |
| `eas submit` asks which app every time | No `ascAppId` | Step 3 |
| The build stays in "Processing" for hours | An Apple delay, or the binary was rejected | Check for an email from App Store Connect. Otherwise, wait |
| A tester sees no Install button | TestFlight is signed in with a different Apple ID than the invited one, or the build isn't in their group | Step 6 |
| The app opens but sign-in fails | The server is down, or the build has the wrong API address | Check `production.env` in `eas.json`, and check that `https://sazai.net` responds |
| "Untrusted developer" on the iPhone | That only happens with ad hoc or development builds, never with TestFlight | Use the `production` profile |

## Quick reference

| Command | What it does |
| --- | --- |
| `eas whoami` | Shows which Expo account you are logged in to |
| `eas build --platform ios --profile production` | Builds the iOS app on Expo's servers |
| `eas submit --platform ios --profile production --latest` | Sends the latest build to TestFlight |
| `eas build --platform ios --profile production --auto-submit` | Builds, then sends to TestFlight |
| `eas credentials` | Shows or resets the iOS certificates and profiles |
| `eas build:list --platform ios` | Lists past iOS builds |
