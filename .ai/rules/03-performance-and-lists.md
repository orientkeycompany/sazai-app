# Performance, Lists, DRY & Motion

- **Atomic store selectors:** Always subscribe to the smallest slice in Zustand (`useSessionStore((s) => s.user)`), never destructure the whole store.
- **Singleton QueryClient:** Instantiate `QueryClient` once at module scope in `app/_layout.tsx`, never inside a component render.
- **Memoization:** Wrap pure UI components (`BrandLockup`, `FormErrorBanner`, `InfoBanner`, list rows) in `React.memo`, and wrap callbacks passed to children in `useCallback`.
- **Zero duplication:** Share Zod field/form schemas (`authSchemas.ts`), TanStack Query mutations (`useAuthMutations.ts`), and UI primitives (`src/components/ui/`). Never copy-paste validation regexes or form wrappers.
- **Virtualize lists:** Always use `FlatList` (or `@shopify/flash-list` for large/heterogeneous lists) with `keyExtractor` and memoized `renderItem`. Never `.map()` a large dataset inside a `ScrollView`.
- **Zero layout shift & Design-Matching Skeletons:** Loading spinners inside buttons (`SazButton`) must preserve button height, and every data-fetching section MUST render a design-matching animated skeleton (`src/components/ui/Skeleton.tsx` using Reanimated `opacity` + `cancelAnimation` cleanup) that mirrors the exact card/field layout — never a centered full-screen `ActivityIndicator`.
- **TanStack Query Caching (Avoid Redundant Requests):** Configure `QueryClient` with `staleTime: 5 * 60_000`, `gcTime: 30 * 60_000`, `refetchOnWindowFocus: false`, and `refetchOnReconnect: false`. Never call unconditional `refetch()` in `useFocusEffect`; rely on `staleTime` + targeted `invalidateQueries` or `setQueryData` on mutations.
- **UI-thread animation:** Use `react-native-reanimated` for animations; never animate layout dimensions (`width`, `height`, `margin`) on the JS thread.
- **No looping slop:** Never add infinite pulsing/shimmering animations to idle UI or headings.
- **Screen states:** Every data-driven screen must explicitly handle loading, error (with retry), and empty states.
- **Dock-aware scrolling:** every scroll container on a tab screen uses `Animated.ScrollView`/`Animated.FlatList` with `onScroll={useDockScroll()}` and `scrollEventThrottle={16}`, and bottom padding of `58 + insets.bottom + 16` (`dockBottomPadding()`) or `pb-28`+.
- **Looping motion is gated:** the only idle loop is the `AppEmptyState` bob (`translateY` only). It must `cancelAnimation` when the screen loses focus, `AppState !== "active"`, reduce motion is on, or on unmount.
- **Lists fill the viewport:** list `contentContainerClassName` includes `grow` so `AppEmptyState` can center in the remaining space.
