# Saz AI v2: Flutter parity plan (overview)

Goal: every Flutter v1 module (`SazAi app/lib/features/*`) rebuilt in the Expo app on the Laravel mobile API (`saz-ai/routes/mobile.php`), phase by phase. After each phase, `npm run typecheck` and `npm test` must both pass.

| File | Phase | Status |
| --- | --- | --- |
| `phases-01-ux-fixes.md` | UX fixes: native confirm dialogs, sheet animation, swipe rows, 2FA rebuild, dark-mode transitions | Done (code); needs on-device check |
| `phases-02-home-notifications.md` | Home, Notifications, Badges, Presence, Push | Done (code); needs on-device check |
| `phases-03-inbox-chat.md` | Inbox, Live chat, Reverb realtime, Customer sheet | Done (code); needs on-device check |
| `phases-04-commerce.md` | Orders, Products, Stores | Done (code); needs on-device check |
| `phases-05-crm-campaigns.md` | Contacts, Campaigns/Templates, Posts, Tickets | Not started |
| `phases-06-ai-channels-analytics.md` | AI settings, Test AI, Knowledge, Channels, Automations, Analytics | Not started |

## Shared building blocks (reuse them, don't rebuild)
- HTTP: `mobileEnvelope` / `mobileRequest` (`src/data/api/httpClient.ts`, accepts a `FormData` body for uploads); `fetchCursorPage` / `parseCursorPage` / `parseOrThrow` (`src/data/api/cursor.ts`).
- Queries: `useWorkspaceQuery`, `useWorkspaceInfinite`, `useWorkspaceMutation`, `useInvalidate`, `workspaceKey` (`src/data/query/workspaceQuery.ts`). Keys are `[name, workspaceId, ...parts]`, with a 5 min staleTime by default.
- UI: `GlassSurface`, `AppSheet`, `OptionPickerModal`, `PickerField`, `SazButton`, `LabeledField`, `FilterChips`, `SkeletonBox` / `SkeletonList`, `StaggeredItem`, `AnimatedPressable`; from `src/features/settings/ui.tsx`: `SettingsPage`, `ListRow`, `ToggleRow`, `Pill`, `EmptyState`, `ErrorState`, `QueryBoundary`.
- Plan gate: `usePlanLocked()` (`src/features/settings/hooks.ts`). Every `$subscribed` module (inbox, orders, products, stores, tickets, posts, automations, ai, channels, analytics) shows the upgrade gate that links to `/(app)/settings/billing`. Contacts, campaigns, templates and knowledge stay open, as on the backend.

## Rules that apply to every phase
- Routes: register each non-tab screen in the `app/(app)/_layout.tsx` Stack. Only 5 tabs, never `href: null`. Route files stay thin: parse params with zod, then render the feature screen.
- Each module gets `src/data/api/<x>Api.ts`, `src/data/models/<x>.ts` (zod) and `src/data/api/__tests__/<x>Api.test.ts`.
- Show a skeleton when `isPending && !data`, never a full-page spinner. Lists use `FlatList` with memo rows and `useCallback` handlers.
- Non-field errors and success messages use toasts. Field errors stay inline (react-hook-form + zod). Async buttons use `SazButton loading`.
- **Destructive or confirm actions use the native `Alert.alert` dialog, not a sheet** (see phase 01).
- **List rows have swipe actions (edit / delete) plus a visible fallback** (see phase 01).
- i18n: add every new key to `en.json` and the 11 other locales, so the parity test in `l10n.test.ts` passes. Use the merge script approach: keys appended, duplicates refused.
- Never touch the backend unless a real API bug is proven. If it is, add a PHPUnit test and run `php artisan test`.
- Never run git commit, push, merge, rebase or tag, and never edit `.gitignore`.

## Final verification (end of phase 06)
`npm run typecheck`, `npm test`, `npx expo export --platform ios --clear`, then go through every screen in light, dark and RTL against a dev backend.
