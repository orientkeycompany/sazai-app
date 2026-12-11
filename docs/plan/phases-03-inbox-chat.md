# Phase 03: Inbox, Live Chat, Customer

Flutter refs: `features/inbox`, `features/chat`, `features/customers`, `data/realtime/reverb_client.dart`, `state/inbox/inbox_providers.dart`.

- **Realtime**: `src/data/realtime/reverbClient.ts` ports the Flutter Reverb client to the built-in `WebSocket` (Pusher protocol 7): connect via `env.reverbHost/Port/Scheme/AppKey`, ping/pong, reconnect with backoff, join private channels via `realtimeApi.broadcastingAuth`, then subscribe and unsubscribe. A single `useRealtime` instance lives in `app/(app)/_layout.tsx`. Events patch TanStack caches, with a debounced invalidate as fallback. Unit test it with a fake socket.
- **inboxApi**: conversations (cursor, search, channel/status/unread filters), create, show, messages (cursor), send (text / multipart attachment / GIF), toggle-ai, status, assign, suggest-reply, macro run, mark-read, typing, gifs, media.
- **Inbox tab**: memo `InboxRow`, search, filter chips, pull to refresh, new-chat sheet, swipe actions (mark read, close).
- **Chat** `app/(app)/chat/[id].tsx`: inverted list, bubbles and media, composer (attachments via `expo-image-picker` / `expo-document-picker`, GIF sheet, saved replies and macros), optimistic send, actions sheet (AI toggle, status, assign), AI suggestion, mark read on open, throttled typing.
- **Customer sheet**: contact info, tags, opt-out toggle, order history (build `contactsApi` here).
- New deps: `expo-image-picker`, `expo-document-picker`, `expo-image`.

## Status (done)
- APIs: `src/data/api/inboxApi.ts` (conversations with folder counts, start, show, messages, JSON/multipart send with a 90 s upload timeout, toggle-ai, status, assign, suggest-reply, macro, mark-read, typing, GIFs with the 503 fallback, media auth scoped to the API host), `crmApi.ts` (contacts list/show/opt-out, orders list). Tests: `inboxApi.test.ts` (13).
- Realtime: `src/data/realtime/reverbClient.ts` (Pusher 7 port) and `inboxRealtime.ts` (team channel, falling back to channel accounts; patches message/conversation caches, debounced list refresh, typing bus, reconnect refetch). Mounted in `app/(app)/_layout.tsx`. Tests: `reverbClient.test.ts` (7), `inboxRealtime.test.ts` (3).
- Inbox tab: search (debounced), folder chips with counts, channel filter, infinite list, pull to refresh, new-chat sheet, `?filter=` from Home.
- Chat `app/(app)/chat/[id].tsx`: header with typing state, status banner, inverted list, bubbles (notes, AI, media, GIF links, delivery ticks), composer (reply/note, photo/file upload ≤10 MB, GIF, saved replies, AI draft with tone, long-press send-and-close, locked bar while AI answers), actions sheet (take over / hand back, close/reopen, assign me / teammate / unassign, macros, customer).
- Customer sheet: info, tags, channels, opt-out toggle, recent orders (order search by phone/name), other chats.
- New deps: `expo-image-picker` (plugin + photo permission text), `expo-document-picker`, `expo-file-system`, `expo-sharing`.

## Not done / follow-ups
- Sending a product card from chat (Flutter "attach product") waits for the products API (phase 04).
- Animated GIFs show static on Android (RN `Image` without Fresco GIF support).
- Orders for a customer come from the order search (no `contact_id` filter on the API); results are filtered by contact id when present.
- Restricted members' channel-account fallback only knows accounts seen in the cached inbox.
- Not checked on device against a live Reverb server.
- Review fixes: media token only goes to the exact API host (look-alike hosts tested); only Tenor links render as GIF images; the WebSocket sends the API origin as `Origin` (Reverb `allowed_origins`); a failed first connect starts the backoff and warns in dev; re-mark read on new customer messages; no back-lock during sends; "+" hidden on locked workspaces.
- Dev setup: the backend's `REVERB_ALLOWED_ORIGINS` (now `saz-ai.test,127.0.0.1,localhost`) must include the host in `EXPO_PUBLIC_API_URL` (e.g. your LAN IP) or the socket is refused.
- On-device checks: the 250 ms gap before the iOS photo picker opens; iOS HEIC photos and recorded audio vs the backend `mimes:jpg,jpeg,png,webp,gif,pdf,mp3,m4a,ogg,mp4` rule.
