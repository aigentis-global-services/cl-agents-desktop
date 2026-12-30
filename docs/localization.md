# Localization

Colmenis ships in English and Spanish (Mexico). English is the source language;
Spanish is a translation. The UI language is a per-device setting.

## Turning it on

The **Language** setting (System, Español, English) and following the device
language are off unless the build sets `COLMENIS_LOCALIZATION=1` (see
[configuration](configuration.md)). Off, the UI is English and offers no choice,
as before. Every release, candidate and dev channel build turns it on; tests
and local runs keep it off unless set. To try it locally, put
`COLMENIS_LOCALIZATION=1` in `.env.local` and restart the dev server.

System resolves the device languages in order: the first one that is Spanish or
English wins, and a device with neither gets Spanish. A key missing from the
Spanish catalog shows its English text.

## Layout

```
src/i18n/
  locale.ts            the choice (localStorage `colmenis-locale.v1`), the flag, the active locale
  intl.ts              IntlShape per locale for code outside React (activeIntl, intlFor)
  LocaleProvider.tsx   react-intl provider; set above the app in main.tsx
  LanguageSetting.tsx  the Settings row
  format.ts            number, USD, date and list helpers by the active locale
  errors.ts            server error code and reason to client text
  request.ts           Accept-Language for BuilderLab and runtime requests
  pseudo.ts            the development pseudo-locale (en-XA)
  messages/en.json     extracted from the source, committed, sorted by id
  messages/es.json     translated, sorted by id
```

Catalogs map a dotted id to an ICU message (`errors.limit_reached`,
`settings.language.title`). Ids are explicit and stable.

## Adding text

1. Declare the message next to the code that shows it, with an id and the
   English `defaultMessage`: `defineMessages` or `intl.formatMessage` in code,
   `<FormattedMessage>` or `useIntl` in components. Code outside React uses
   `activeIntl()`; text a whole channel reads uses the organization's language
   with `intlFor(language)`.
2. `pnpm i18n:extract` rewrites `src/i18n/messages/en.json`.
3. Add the Spanish text to `es.json` (style: tú, infinitive on buttons,
   sentence case, `¿` and `¡`, no final period on labels).
4. Plurals are ICU `plural` with an `other` branch. Never build a sentence from
   fragments.

Dates, numbers and currency go through `src/i18n/format.ts`. Machine formats
(ISO dates, parsed zone names, text read by agents) stay explicit and say so.

## Requests

Every Builderlab and runtime request carries `Accept-Language` with the UI
language (`es` or `en`). A build without the language choice sends `en`, since
the servers answer in Spanish when the header is missing.

## Server errors

The server's `error.code` and `error.reason` are the stable API. Add the text
for a code to `src/i18n/errors.ts`; `errorMessage` falls back from
`code.reason` to `code` to the server's `message`.

`src/i18n/error-codes.json` is a copy of the workspace's `docs/error-codes.json`,
the list of every code and reason BuilderLab and the runtime return.
`src/i18n/error-codes.test.ts` fails when one of them has no text in
`errors.ts` or no Spanish in the catalog. When the server adds a code, copy the
list again and add its text.

## Checks

- `pnpm i18n:check` (part of `pnpm check`) fails when `en.json` differs from
  the source, and when a migrated area gains a hard-coded user-facing string.
  Migrated areas are listed in `scripts/i18n/literal-baseline.json`, with 0.
- The catalog test requires every English key in Spanish, with the same
  arguments and an `other` branch on each plural.
- In a development build, the Language setting offers a pseudo-locale (accented,
  40% longer text) that makes text without a message, and truncated layouts,
  visible.
