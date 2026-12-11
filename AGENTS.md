# Saz AI Mobile App (React Native + Expo) — Instructions for Agents

Read this file, then every file in `.ai/rules/` that touches your task, before you change code.

## Hard rules

- **Never commit, push, merge, rebase or tag.** No `git commit`, `git push`, `git merge`, no scripts that do it. The developer commits by hand.
- Never edit `.gitignore` unless the developer asks for a specific entry.
- No AI attribution anywhere (code, comments, commit messages).
- Never hard-code a user-facing string. Add it to `src/l10n/en.json` (source of truth).
- Never call `fetch` or the network directly from a screen or UI component. Everything goes through `src/data/api/*` and TanStack Query hooks.
- Never duplicate validation schemas, API helpers, or UI primitives. Share via `src/components/ui/` and feature-level hooks/schemas.
- Run `npm run typecheck` (`tsc --noEmit`) and `npm test` before you hand off. Both must be clean.

## Project in one paragraph

React Native (Expo SDK 58+, TypeScript, Expo Router, NativeWind v5 + Tailwind CSS v4) mobile app (iOS + Android) for Saz AI shop owners: one inbox for WhatsApp / Instagram / Messenger / Telegram / web chat, an AI that answers from the shop's products and facts, orders taken in chat, analytics, campaigns. Currently configured with English (`src/l10n/en.json`), structured for future `ckb`/`ar` localization. Auth and data run on the Laravel mobile API (`/api/mobile/v1/*`).

Rules index: `.ai/rules/README.md`

## Commands

```
npm install
npx expo start
npx expo start --clear
npm run typecheck
npm test
```

Config: `.env.local` (git-ignored, template `.env.example`) -> `src/core/config/env.ts`. Never commit `.env.local`.

## Session handoff format (required)

```
### Suggested commit message
feat(x): add X screen with empty, loading and error states
```

Commit subject: conventional prefix (`feat`, `fix`, `refactor`, `perf`, `style`, `test`, `docs`, `chore`), imperative, under 72 characters, no emoji, no AI mention. Optional short body.

## Learned rules

- When adding or changing translation strings, update only the English (`en`) language file (`src/l10n/en.json`) unless asked to localize others.
- Any translation work (any language, any file) must use the `localize` skill and follow `.ai/rules/06-translations.md`.
- Use the same design-matching skeleton loading animation for all loading states in the app, not only search.
- When changing any backend mobile API, add a dedicated test for each mobile endpoint and run the test suite after every change.
