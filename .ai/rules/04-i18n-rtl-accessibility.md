# Localization (i18n), RTL & Accessibility

## Locales

- Source of truth: `src/l10n/en.json` (English-only for now; `i18next` structure is ready for `ckb` and `ar` when added).
- Never hard-code user-facing strings in `.tsx` files; read via `useTranslation()`.
- Keep key names semantic (never platform-prefixed like `mobile_*`).

## RTL & Layout Readiness

- Use logical Tailwind utilities (`ps-`, `pe-`, `ms-`, `me-`) instead of `pl-`, `pr-`, `ml-`, `mr-` so future RTL locales work automatically.
- Email addresses, OTP digits, reset codes, and URLs always render LTR (`writingDirection: "ltr"` / `text-left`).
- Every form text input must use `placeholderTextColor="#B4B2C3"` so placeholders never look like entered text.

## Accessibility

- Minimum touch target: `44x44` (`48x48` preferred for primary controls). Grow `hitSlop` or container padding rather than inflating icons.
- Icon-only buttons must include `accessibilityRole="button"` and `accessibilityLabel`.
- Error banners and live notices must use `accessibilityRole="alert"` or `accessibilityLiveRegion="polite"`.
- Maintain >= 4.5:1 WCAG AA text contrast in both light and dark modes.

## Text Clipping & Adaptive Layout

- Kurdish/Arabic (`Vazirmatn`) text needs line-height `1.45–1.65` (e.g. `text-[11px] leading-[16px]`, `text-[14px] leading-[22px]`) and `letterSpacing: 0`; set explicit `leading-*` on any single-line label, badge, pill or button.
- Row text sits in `min-w-0 flex-1`; single-line labels use `numberOfLines={1}` (+ `adjustsFontSizeToFit` where tight, e.g. dock labels).
- Never use font weights `< 400` on text `>= 12px` or smaller.
- Wide screens: `AppSheet`, `DialogHost`, forms and `AppEmptyState` are capped at `560px` (dialog `360px`) and centered; respect horizontal safe-area insets in landscape (the dock uses `max(16, insets.left/right)`).
- Icon-only controls keep a `>= 44x44` hit area via `hitSlop` when the visual is smaller (e.g. sheet close `30x30` + `hitSlop={7}`).
