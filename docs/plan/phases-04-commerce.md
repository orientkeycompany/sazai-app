# Phase 04: Orders, Products, Stores

- **Orders tab**: KPI strip, status chips, search, cursor list. `app/(app)/orders/[id].tsx` shows the detail and a status-update sheet; `useBlockBackNavigation` while it saves.
- **Products** `app/(app)/products/index.tsx`: summary, filter sheet (category, stock, search), form sheet with photo (multipart `POST /products`, `POST /products/{id}`), swipe to edit or delete, import sheet (file via document picker, template download and share via `expo-file-system` + `expo-sharing`, website import).
- **Stores** `app/(app)/stores/index.tsx`: list, editor sheet, bridge pair code, test, sync, Shopify and WooCommerce OAuth via `WebBrowser.openAuthSessionAsync`, refetch on return.
- New deps: `expo-file-system`, `expo-sharing`.
