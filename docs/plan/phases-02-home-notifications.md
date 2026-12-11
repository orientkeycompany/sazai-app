# Phase 02: Home, Notifications, Badges, Presence, Push

## Done so far
- `httpClient.ts`: `FormData` body support (no JSON content type).
- `src/data/api/cursor.ts`: cursor page parse/fetch, plus `parseOrThrow`.
- `src/data/query/workspaceQuery.ts`: workspace-scoped query, infinite and mutation hooks.
- `SkeletonList` (`Skeleton.tsx`), `FilterChips` (`src/components/ui/FilterChips.tsx`), `timeAgo` (`src/core/utils/time.ts`).
- `notificationsApi.ts`, `realtimeApi.ts` (badges, presence, broadcasting auth, push tokens) and models in `src/data/models/notifications.ts`. Tests: `notificationsApi.test.ts`, 9 passing.
- `NotificationsScreen.tsx` + `app/(app)/notifications.tsx`: All / Unread / category chips with counts, infinite list, optimistic mark-read, mark all, clear all, tap opens the deep link (`order`, `conversation`, `ticket`, `knowledge`).
- `src/core/push/push.ts`: permission, then device token, then `POST /push-tokens`. `DELETE` runs on sign-out (`sessionStore.signOut`). `expo-notifications` is installed and its plugin added to `app.json`.
- `useAppPresence` (ping every 60 s while the app is in front) and `usePushTaps` (push tap opens the target, cold start included), both mounted in `app/(app)/_layout.tsx`.
- Header bell goes to `/(app)/notifications` with an unread count. The tab bar shows inbox (waiting chats) and orders (pending) counts from `GET /badges`.
- Home: grid of 11 module shortcuts with a plan-lock marker; latest-order rows open `/orders/[id]`.

## Remaining
- ~~i18n keys in 12 locales~~ (done); ~~native clear-all confirm and swipe mark-read~~ (done in phase 01).
- ~~Home parity~~ (done): header quick actions (add product, new campaign, test AI, customers) on a wave that grows with them; low-stock "Products" link; task rows open inbox `?filter=waiting` / orders `?status=pending` (those tabs must read the params in phases 03/04).
- ~~Typecheck and tests~~ (done: 0 errors, 54/54).

**Status: done.** Needs on-device check (push needs Firebase config).

## Known limits
- iOS push: `getDevicePushTokenAsync` returns an APNs token, but the backend sends through FCM. Firebase config (`google-services.json` / `GoogleService-Info.plist`) is needed before push works. Registration fails silently until then, including in Expo Go.
- Shortcut and deep-link targets (`/products`, `/chat/[id]`, ...) only exist once their phases ship. Until then they land on not-found.
