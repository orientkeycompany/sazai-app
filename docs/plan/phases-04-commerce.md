# Phase 04: Orders, Products, Stores

- **Orders tab**: KPI strip, status chips, search, cursor list. `app/(app)/orders/[id].tsx` shows the detail and a status-update sheet; `useBlockBackNavigation` while it saves.
- **Products** `app/(app)/products/index.tsx`: summary, filter sheet (category, stock, search), form sheet with photo (multipart `POST /products`, `POST /products/{id}`), swipe to edit or delete, import sheet (file via document picker, template download and share via `expo-file-system` + `expo-sharing`, website import).
- **Stores** `app/(app)/stores/index.tsx`: list, editor sheet, bridge pair code, test, sync, Shopify and WooCommerce OAuth via `WebBrowser.openAuthSessionAsync`, refetch on return.
- New deps: `expo-file-system`, `expo-sharing`.

## Status (done)
- APIs: `crmApi.ts` `ordersApi` (list with first-page `summary`, show, status PATCH); `productsApi.ts` (list, summary, multipart save that always sends every field, delete, file/website import, CSV template download); `storesApi.ts` (overview, connect, update without `platform`/`store_url`, test, sync, delete, bridge pair code, https-only OAuth URL, callback check). Models in `src/data/models/commerce.ts`. Tests: `commerceApi.test.ts` (13).
- Shared: `money()` in `src/core/utils/money.ts` and `ORDER_STATUS` in `src/features/orders/orderStatus.ts` (Home and Customer sheet now use them). `SettingsPage` takes a `fallback` for back on deep links.
- Orders tab: KPI strip, status chips with counts, debounced search, cursor list, `?status=` param. `orders/[id]`: totals, items, customer, timeline, sync error, open chat, status sheet from `allowed_transitions`, native confirm for cancel, back locked while saving.
- Products `/products` (`?new=1` opens the form): stat cards, search, filter sheet (stock, category), swipe edit/delete plus visible delete, form sheet with cropped JPEG photo (≤5 MB), import sheet (CSV/XLSX ≤10 MB, template share, website).
- Stores `/stores`: list with status, platform picker then editor (credentials per platform, website permission, order push), Shopify/WooCommerce OAuth via `openAuthSessionAsync`, stores refetched on every return, test/sync/disconnect in the editor, bridge pair code sheet, recent sync log. `app/oauth/callback.tsx` steps back if the router also opens the redirect.

## Not done / follow-ups
- Sending a product card from chat (phase 03 follow-up) is still open.
- Product photos load from the public storage URL; private storage would need the auth header.
- Not checked on device: OAuth round trip on Android/iOS, CSV share sheet, photo crop output type on iOS.
