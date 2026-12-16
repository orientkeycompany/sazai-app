# Translations

Use the `localize` skill for any translation work. This file owns the project-specific parts.

## Files

- Source of truth: `src/l10n/en.json`. Flat keys, i18next `{{var}}` placeholders.
- Locales: `ar`, `ckb`, `de`, `es`, `fr`, `id`, `it`, `ja`, `pt`, `tr`, `zh` (registered in `src/l10n/languages.ts`).
- Default: add or change strings in `en.json` only. Translate other locales only when asked.

## When translating

- Keys, key order and every `{{placeholder}}` stay identical to `en.json`. No extra plural keys (`_two`, `_few`, ...) that `en.json` lacks.
- Keep brands and acronyms as-is: `Saz AI`, `WhatsApp`, `Instagram`, `Messenger`, `Telegram`, `AI`, `API`, `OTP`, `2FA`, `CSV`.
- Short UI tone: buttons, tabs and badges must fit mobile widths.
- `ar`: modern standard Arabic. `ckb`: Kurdish in Kurdish script (`ی` `ک` `ە` `ڕ` `ڵ` `ۆ` `ێ`), never Arabic `ي` `ك` `ه`.
- `pt` is Brazilian Portuguese; `zh` is Simplified Chinese.
- No English left in a non-English file, except brands and technical strings.

## Check

- `npm test -- src/l10n` must pass (key parity across all locales).
