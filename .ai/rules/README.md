# SazAi React Native Rules Index

Single source of truth for humans and AI coding agents. Each rule lives in **one** file—do not duplicate rules across files.

| File | Owns |
| --- | --- |
| [01-design-system-and-tailwind.md](01-design-system-and-tailwind.md) | Color tokens, typography (`Vazirmatn`/`Geist`), 4px grid, concentric radii, NativeWind v4 / Tailwind CSS rules, anti-slop |
| [02-architecture-state-routing.md](02-architecture-state-routing.md) | Layer boundaries, Expo Router thin routes, TanStack Query + Zod, Zustand session store, `expo-secure-store`, 401 guard |
| [03-performance-and-lists.md](03-performance-and-lists.md) | `FlatList`/`FlashList` virtualization, memoized items, Reanimated UI-thread motion, skeleton stability |
| [04-i18n-rtl-accessibility.md](04-i18n-rtl-accessibility.md) | `ckb`/`en`/`ar` workflow, RTL logical classes, formatters, touch targets, WCAG AA contrast |
| [05-security-and-quality.md](05-security-and-quality.md) | Secrets, logging, TypeScript strictness, Jest tests, Git & handoff rules |
| [06-translations.md](06-translations.md) | Locale files, translation rules, `localize` skill usage, key-parity check |
