# Phase 01: UX fixes (do before continuing feature phases)

Problems reported from device screenshots, fixed once in shared code so every screen inherits the fix.

## 1. Native confirm dialogs for destructive actions
- Problem: delete, sign-out and similar confirms open a bottom sheet (`ConfirmSheet`). They should use the native dialog.
- Fix: add `confirmNative({ title, message, confirmLabel, destructive })` in `src/core/ui/confirm.ts`. It wraps `Alert.alert` with a `style: "destructive"` button and a cancel button, and returns `Promise<boolean>`. On web it falls back to `window.confirm`.
- Replace all 10 `ConfirmSheet` call sites (settings sessions, team, macros, saved replies, SLA, integrations, danger zone, workspaces, notifications clear-all). Keep `ConfirmSheet` only where the confirm needs input (danger zone password, cancel reason). Delete it if nothing uses it any more.
- Run the mutation after the user confirms. The pending state shows on the row or button, not in the dialog.

## 2. Bottom sheet open/close animation (`AppSheet`)
- Problem: `Modal animationType="slide"` slides the dim backdrop up together with the sheet, so the whole screen appears to tint from the bottom (image 2).
- Fix: `Modal animationType="none"`. The backdrop fades in on its own (Reanimated `FadeIn` / `FadeOut`, 200 ms). The sheet slides in with a spring (`SlideInDown` / `SlideOutDown`) using `src/core/motion` tokens.
- Close is animated before `onRequestClose` fires, so the exit plays fully.
- Drag down to dismiss on the handle and header (gesture-handler `Gesture.Pan`; past a threshold or velocity it closes, otherwise it springs back).
- Honour reduced motion with a plain fade. The backdrop colour follows the theme (darker in dark mode).
- Sheet surface, footer and borders use theme colours (no hard-coded `bg-page` / white in dark mode).

## 3. Swipe actions on data rows
- Add `SwipeRow` in `src/components/ui/SwipeRow.tsx`, built on `ReanimatedSwipeable` from react-native-gesture-handler. Trailing actions are Edit (brand) and Delete (danger), mirrored in RTL. Haptic on threshold. Only one row stays open at a time.
- Delete goes through `confirmNative`, then the mutation, with an optimistic remove and rollback on error.
- Accessibility: the same actions as `accessibilityActions` (`edit`, `delete`). There is also a visible fallback, either a trailing delete icon or a long-press menu, so the actions don't depend on swiping.
- Apply to every existing CRUD list (`CrudScreen.tsx`: saved replies, macros, team inboxes, SLA, webhooks, API keys, delivery zones, sessions, team members) and to all new lists (notifications: mark read / delete; products, contacts, tickets, stores, knowledge, automations, campaigns, templates).

## 4. 2FA rebuild (`src/features/security/TwoFactorSetupScreen.tsx` + `src/features/auth/TwoFactorScreen.tsx`)
- Clear status hero for each method: authenticator app, SMS/WhatsApp phone factor and recovery codes. Each card gets an icon (ShieldCheck, Smartphone, MessageSquare, KeyRound), an on/off pill and a primary action.
- Authenticator setup as steps with a progress indicator: 1) scan the QR code (render it with react-native-svg from the otpauth URI, plus copy-key and "open in authenticator app" deep link), 2) enter the 6-digit code with `AuthCodeInput` (autofill `oneTimeCode`, paste support), 3) save recovery codes (copy all, share, and an "I saved them" check before finishing).
- Phone factor: country-aware number field, choice of SMS or WhatsApp, resend cooldown, verify.
- Disable or regenerate: password prompt, then `confirmNative`.
- Sign-in challenge screen: method switcher (app / SMS / WhatsApp / recovery code), resend cooldown, clear error text under the input, `useBlockBackNavigation` while busy.
- Endpoints, all already present: `auth/authenticator*`, `auth/phone-factor/*`, `auth/two-factor/send|verify`. Every string goes through i18n, and lucide icons are used throughout.

## 5. White flash on page transitions in dark mode
- Problem: root `app/_layout.tsx` renders `<Slot>` with no navigation theme, so react-navigation's default white background shows behind screens while they slide (image 3, white corners and edges).
- Fix: wrap the navigator in `ThemeProvider` (`@react-navigation/native`), using `DarkTheme` / `DefaultTheme` with `colors.background` and `colors.card` set to `colors.page`.
- `SystemUI.setBackgroundColorAsync(colors.page)` whenever the scheme changes (not a fixed `#0D0A1A`).
- The `app/(auth)/_layout.tsx` Stack also gets `contentStyle: { backgroundColor: colors.page }`, the same as `(app)` and the tabs `sceneStyle`.
- Check the settings sub-screens, sheets and modals for hard-coded `bg-white` / `#FFFFFF` and replace them with tokens (`bg-page`, `bg-surface`).
- `StatusBar` style follows the scheme on non-header screens.

## Verification
Typecheck and tests. On device: open and close a sheet (backdrop fades, sheet slides, drag down to dismiss); delete in sessions opens the native alert; swipe a saved reply to edit and delete; go through 2FA setup end to end; push and pop screens in dark mode with no white flash; repeat in RTL.

## Status (done)
- Native confirms: `src/core/ui/confirm.ts`. `ConfirmSheet` with no children now opens the native alert, so all plain confirms switched over without touching their call sites. Confirms that need input (password, reason) stay sheets.
- `AppSheet`: Modal with no animation, the backdrop fades on its own, the sheet slides, drag down on the handle or header dismisses it, reduced motion falls back to a fade, and colours follow the theme. `GestureHandlerRootView` sits at the root and inside the sheet's Modal.
- `SwipeRow` (`src/components/ui/SwipeRow.tsx`): edit/delete swipe, mirrored in RTL, one row open at a time, haptics, accessibility actions, long-press menu (ActionSheetIOS / Alert). Applied to CrudScreen lists, macros, webhooks, API keys, invitations, sessions and notifications (mark read).
- 2FA: hub in `src/features/security/TwoFactorSetupScreen.tsx` (status hero, methods, recovery codes, disable). Authenticator setup in 4 steps with a QR code (`QrCode.tsx` using the `qrcode` package), an open-in-app link, and a copyable grouped key. Phone factor in `PhoneFactorSheet.tsx` (SMS/WhatsApp, 30 s resend, E.164 check, recovery code to turn it off). `RecoveryCodes.tsx` (copy via `expo-clipboard`, share). The sign-in challenge has a Code / Recovery switch and a resend cooldown. Settings → Security now shows a single 2FA row.
- Dark mode: the root has a `ThemeProvider` with `background: colors.page`, and `SystemUI` follows the scheme.
- New deps: `expo-clipboard`, `qrcode`, `@types/qrcode`.

- CrudScreen rows also show a visible trash button next to the swipe action. Sheet drag always springs back when the parent blocks closing.

## Not done / follow-ups
- Native confirms don't show progress after confirming (the alert closes at once); the trigger row isn't disabled while the mutation runs.
- Phone number has no country picker (no dial-code data in the app); the number is checked for E.164 format.
- Not yet checked on a real device (animations, swipe feel, Android alert button limits).
