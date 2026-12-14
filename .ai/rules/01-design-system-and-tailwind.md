# Design System, NativeWind v5 (Tailwind v4) & Anti-Slop

Source of truth for design tokens: `global.css` (`@theme`). Never hard-code a hex color, radius, or font family in components when a Tailwind token exists.

## Color Tokens (`global.css`)

- **Brand:** `brand` (`#6A54D8`), `brand-dark` (`#4B36B8`), `brand-soft` (`#F1EEFD`)
- **Page background:** screens use `bg-page` (same value as `canvas`: `#FAFAFC` light, `#0F0F13` dark); keep `page`, `canvas` and `navTheme.background` identical in `global.css` and `theme.ts`.
- **Canvas & Surfaces:** `canvas` (`#FAFAFC`, dark `#0F0F13`), `surface` (`#FFFFFF`, dark `#1C1C21`), `surface-soft` (`#FAF9FD`), `field` (`#F2F0F9`, dark `#202026`)
- **Text:** `ink` (`#13111C`, dark `#F8FAFC`), `text2` (`#4A4760`), `muted` (`#6B6880`), `faint` (`#8A87A0`, decorative only), `placeholder` (`#B4B2C3`)
- **Borders:** `border` (`#E2E0EC`, dark `#37363E`), `divider` (`#EEEBF5`)
- **Semantic:** `success` (`#15803D` on `success-bg` `#E8F7EE`), `warning` (`#B45309` on `warning-bg` `#FFF4E0`), `danger` (`#B91C1C` on `danger-bg` `#FEF1F1`), `info` (`#075985` on `info-bg` `#E0F2FE`)

## NativeWind v5 + Tailwind CSS v4 Rules

- **16px rem lock (mandatory):** `react-native-css` defaults `1rem = 14px`, which shrinks all spacing and font utilities on iOS/Android. Always keep `:root { font-size: 16px; }` in `global.css` and `inlineRem: 16` in `metro.config.js`.
- **CSS-first config:** Tailwind v4 uses `@theme` and `@source` inside `global.css` (plus `postcss.config.mjs`). Do NOT create a `tailwind.config.js`.
- **Babel & Metro:** `babel.config.js` uses only `babel-preset-expo` (no `nativewind/babel` or `jsxImportSource`). `metro.config.js` wraps config with `withNativewind(config, { inlineRem: 16 })` from `nativewind/metro`.
- **Root CSS import:** Import `../global.css` at line 1 of `app/_layout.tsx`.
- **Class merging:** Use `cn()` from `@/core/utils/cn` (`clsx` + `tailwind-merge`) when merging conditional or caller `className` props.
- **Single styling engine:** Use `className` for layout, spacing, colors, and radii. Reserve `style` only for dynamic numeric values (e.g. Reanimated animated styles) or `fontVariant: ["tabular-nums"]`.
- **RTL-safe utilities:** Use logical Tailwind classes (`ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`) instead of `pl-`, `pr-`, `ml-`, `mr-`, `left-`, `right-`.
- **Metro cache:** After editing `global.css`, `babel.config.js`, `metro.config.js`, or `postcss.config.mjs`, restart with `npx expo start --clear`.

## Mobile UI/UX Scale (Balanced Mobile Proportions)

- **Typography:**
  - Auth / hero title: `24px` Bold (`leading-[30px]`)
  - App page title: `22px` Bold (`leading-7`)
  - Subtitle / lead: `14.5px` (`leading-[22px]`)
  - Body & text input: `15px`
  - Field label: `13.5px` Medium
  - Meta / badge / caption: `12.5px` (never below `12px`)
- **Touch targets & controls:**
  - Primary button & text input height: `48px` (`h-12`, `rounded-button`/`rounded-field` = `14px`)
  - Compact button: `42px` (`h-[42px]`)
  - OTP digit cell: `50px` tall (`h-[50px]`, `text-[20px] font-num-semibold`)
  - Header icon button: `40x40px` (`h-10 w-10`, `18px` icon, `rounded-[12px]`)
- **Layout & spacing:**
  - Strict 4px grid (`gap-1` 4px, `gap-2` 8px, `gap-3` 12px, `gap-4` 16px, `gap-6` 24px, `gap-8` 32px).
  - Screen horizontal edges: `px-5` (`20px`); field gap `gap-3.5` (`14px`).
  - Cards: `p-4` (`16px`), `rounded-card` (`16px`), `1px` hairline `border-border` over heavy shadows.
  - Keep nested corners concentric (`R_outer = R_inner + padding`).

## Typography & Fonts

- **Fonts:** `Vazirmatn` (`font-sans`, `font-sans-medium`, `font-sans-semibold`, `font-sans-bold`) for UI text; `Geist` (`font-num`, `font-num-semibold`) with `fontVariant: ["tabular-nums"]` for numbers, OTP digits, prices, and timers.

## Icons

- Use `lucide-react-native` exclusively (`size={19}`–`20`, `strokeWidth={1.75}`).
- Never wrap icons in decorative colored gradient tiles. Color icons only for semantic meaning or brand active state.

## Anti-Slop (Strictly Banned)

- **Visual:** Purple/indigo/rainbow mesh gradients, glowing backgrounds, neon shadows, decorative blobs, sparkle emojis/icons for AI, emoji in UI labels, cards nested inside cards.
- **Copy:** Exclamation-heavy errors, hype words ("supercharge", "seamless", "magic"), greeting headlines like "Welcome back!". State what happened and what to do in plain words.
- **Code:** Pass-through wrapper components, commented-out dead code, duplicate helpers.

## OS-Version-Detected Liquid Glass System

- **Capability detection (`src/core/ui/glassCapabilities.ts`):** `getGlassTier()` selects the highest fidelity glass surface supported by the device OS:
  - iOS 26+ (`isLiquidGlassAvailable()`): `ios-liquid-glass` (native `GlassView` from `expo-glass-effect`)
  - iOS < 26: `ios-blur` (`BlurView` with `systemChromeMaterialLight`)
  - Android 12+ (`API >= 31`): `android-blur` (`BlurView` with `experimentalBlurMethod="dimezisBlurView"`)
  - Android < 12: `android-translucent` (frosted translucent surface)
  - Web: `web-glass` (`backdrop-filter: blur(20px) saturate(180%)`)
- **Shared primitive (`src/components/ui/GlassSurface.tsx`):** Always use `<GlassSurface variant="card" | "pill" | "sheet" | "header-pill" interactive?>` instead of calling `GlassView` or `BlurView` directly.

## Feedback & Loading States

- **Floating Liquid Glass Toasts (`src/state/toastStore.ts` + `ToastHost.tsx`):** Use `showToast(message, { tone: "success" | "error" | "info" })` for all success notices, info notices, and non-field API/action errors. Keep field-level validation messages inline beneath their `LabeledField` / `PasswordField` / `AuthCodeInput`.
- **Inline Button Loading:** Every async button (`SazButton` `loading` prop) MUST show an inline spinner alongside its label while pending and disable duplicate taps.
- **Canonical Bottom Sheets (`src/components/ui/AppSheet.tsx`):** Always use `<AppSheet>` for modal bottom sheets (picker lists, workspace switcher, legal docs) — includes top grabber handle, dimmed tap-to-close backdrop, adaptive height (`compact` / `tall`), live RTL/LTR direction sync, and safe-area footer padding.

## Glass Chrome vs Content Surfaces

- **Glass only on floating chrome:** dock (`FloatingTabBar`), header pills, workspace switcher capsule, `AppSheet`, `DialogHost`, `ToastHost`. Cards, rows and stat blocks stay opaque `bg-surface` + `1px border-border`; never blur content or nest cards.
- **Glass separation:** light `rgba(255,255,255,0.88)` fill + `1px rgba(19,17,28,0.10)` hairline; dark `rgba(24,24,31,0.80)` + `1px rgba(255,255,255,0.14)` rim. Never use Android `elevation` under glass; the dock may add a soft iOS-only shadow on a non-clipped wrapper view, never inside `GlassSurface`.
- **Fallback:** reduced transparency (iOS) and `android-translucent` render the specular frost fallback (solid fill + soft top highlight + the same rim), with no blur layer.
- **Blur budget:** at most 1–2 live blur/glass layers on screen; never nest them; never inside list rows.
- **Dock:** `FloatingTabBar` is one pill, `58px` tall (`50px` in short landscape), `max-w-[440px]`, `20px` icons, `11px` single-line labels, a sliding brand-tint lens measured from layout (RTL-safe). It hides on scroll down via `useDockScroll()` (`src/core/ui/dockScroll.ts`).
- **Header:** `CurvedHeader` is two-tier: avatar + greeting over full name + `40x40` header pills, then a full-width workspace switcher (`h-11`, radius `14`).
- **Overlays:** pickers, filters, forms and legal docs use `AppSheet` (`28px` top radius, `36x4.5` grabber, `30x30` close with `hitSlop`, light haptic on open/dismiss). `DialogHost` is only for short destructive or critical confirmations.
- **Empty states:** always `AppEmptyState` (via `EmptyState`/`ErrorState` in `settings/ui.tsx`); never a bare text block.
- **Dock active state:** the active tab gets a stadium lens (fill `rgba(106,84,216,0.14)` + `1px rgba(106,84,216,0.20)` border; dark `0.26` / `rgba(139,124,246,0.32)`) rendered above the glass backdrop and below the icons/labels, plus a bold brand label and heavier icon stroke. Measure tab slots inside the 5-tab pill only, clip the lens in an `overflow: hidden` layer with the pill radius, animate with `withTiming` 180ms `Easing.out(Easing.cubic)`; lens is `height - 8` tall, `tabWidth - 8` wide.
- **Circular glass controls:** set `radius = size / 2` on `GlassSurface` and `collapsable={false}`; give the pressable `zIndex: 2` above the glass backdrop.
- **StatusBar:** rendered once in `app/_layout.tsx` (light on the Home tab and in dark mode, `animated`); never add a `<StatusBar>` in a screen or component.
- **Tabs:** `Tabs` uses `lazy: false` (lazy first-visit mounting flashes Home) + `freezeOnBlur`, and the dock only calls `navigation.navigate(route.name)`.
- **On-brand glass:** `tone="on-brand"` / `variant="header-pill"` MUST bypass `GlassView`/`BlurView` (native glass washes out over brand colors and squircles small circles) and render plain translucent white: `rgba(255,255,255,0.16)` fill (`0.26` pressed), `1px rgba(255,255,255,0.28)` border, `#FFFFFF` icons at `strokeWidth={1.85}`, no shadow. Header icon buttons use `HeaderCircle` in `CurvedHeader`.
- **Layer isolation:** `GlassSurface` is `collapsable={false}` with its backdrop at `zIndex: -1` behind children; floating controls put the pressable at `zIndex: 2`.
- **Circles on iOS:** every circular control uses `borderRadius = size / 2` with `borderCurve: "circular"` (never `rounded-full` or a squircle); `GlassSurface` applies `borderCurve: "circular"` to all variants.
- **Inputs, chips and cards** are solid `bg-surface` (`variant="card"` for search fields) with a `1px` `border-border` (`#E2E0EC`) so they stand out on the `#FAFAFC` canvas.
