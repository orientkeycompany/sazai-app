# Architecture, State & Routing

## Layer Boundaries

- **`app/` (Expo Router):** Thin route files only. Validate route params with `zod` and delegate immediately to screen components in `src/features/*`. Never put business logic or `fetch` calls in `app/`.
- **`src/features/`:** Feature screens and feature-local components (`auth/`, `home/`, etc.).
- **`src/components/ui/`:** Shared canonical UI primitives (`SazButton`, `LabeledField`, `PasswordField`, `AuthCodeInput`, `BrandLockup`, `FormErrorBanner`, `InfoBanner`). Reuse, never recreate.
- **`src/data/api/` & `src/data/models/`:** All HTTP calls and Zod response schemas. Every API response is validated at the boundary with Zod.
- **`src/state/`:** Client/session Zustand stores (`sessionStore`). Never duplicate TanStack Query server data into Zustand.
- **`src/core/`:** Environment config (`env.ts`), secure storage adapter (`secureStorage.ts`), `cn` utility.

## State Separation

| Concern | Owner |
| --- | --- |
| Server data & mutations | `@tanstack/react-query` |
| Auth session & UI flags | `zustand` (`useSessionStore`) |
| Route / deep-link state | `expo-router` params (validated with `zod`) |
| Form state & validation | `react-hook-form` + `zod` (`@hookform/resolvers/zod`) |
| Bearer tokens & challenges | `expo-secure-store` (via `secureStorage.ts`) |
| Non-secret preferences (locale) | `@react-native-async-storage/async-storage` |

## Authentication & 401 Handling

- Every authenticated request attaches `Authorization: Bearer <token>` and `Accept-Language: <locale>`.
- **Single-flight 401 guard:** On `401 Unauthorized` from any authenticated endpoint, coalesce concurrent failures behind a single logout flow, wipe `secureStorage`, clear TanStack Query cache, reset `sessionStore`, and route to `/(auth)/login`.
- **Multi-workspace teardown:** On workspace switch or sign-out, clear all workspace-scoped query caches before hydrating the new workspace.

## Sensitive Screen Back-Navigation Lock

- Sensitive auth, verification, security, and onboarding flows MUST block accidental iOS edge swipe-back (`gestureEnabled: false`) and Android hardware back (`BackHandler` via `useBlockBackNavigation` in `src/core/navigation/useBlockBackNavigation.ts`).
- Declare `options={{ gestureEnabled: false }}` statically in `app/(auth)/_layout.tsx` for `verify-email`, `two-factor`, `setup-workspace`, and `social-onboarding` so there is no unguarded window before mount.
- Multi-step or mutation-heavy screens (`ForgotPasswordScreen` steps 2–3, `TwoFactorSetupScreen` while busy, and any future sensitive flow) MUST call `useBlockBackNavigation(blocked, onBlockedBack)` dynamically so iOS swipe-back is disabled on sensitive steps and during in-flight requests.
