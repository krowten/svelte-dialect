# Changelog

All notable, user-visible changes to `svelte-dialect`.

## Unreleased (0.2.0)

- **Changed:** the locale cookie is read and written only while `strategy`
  includes `'cookie'`. A strategy without it used to have `setLocale` (and,
  with `detectOnBarePath`, `handle`) write a cookie nothing read; now it
  writes none.
- A `strategy` entry can be an object `{ get?, set? }`, a locale source of
  your own (`localStorage`, a desktop app's settings). `get` joins the lookup
  chain and is matched like a language list (`de-AT` finds `de`); `set` is
  called by every `setLocale`. Browser only. The type is exported as
  `CustomLocaleSource`.
- `setLocale(locale, { persist: false })` switches without storing the
  locale: no cookie, no `set`. For a locale the app derived, such as the
  system language read at startup.
- `createDialect` returns `onLocaleChange(listener)`: a subscription to every
  change of the active locale, whatever caused it, for code outside Svelte's
  reactivity. Returns an unsubscribe function.
- `createDialect` returns `negotiate(tags)`: the offered locale that best
  matches a tag or a preference list, for a locale that arrives
  asynchronously, such as the OS language from `@tauri-apps/plugin-os`.
- Consumer builds no longer print Svelte's `state_referenced_locally` warning
  for the package's own `core.svelte.js`.
- The documentation moved to svelte-edda and covers every export, option,
  warning and error, with new pages on testing, deployment, recipes and
  desktop apps, in English, Russian and German.

## 0.1.1

- `npx sv add svelte-dialect` imports `#lib/i18n.ts` in the hooks of a
  TypeScript project, the file it actually wrote (`#lib/i18n.js` in a
  JavaScript one). The README and docs examples import `.ts` too.
- The README shows how to pass the `sv add` answers inline.

## 0.1.0

First public release.

- `createDialect` from `svelte-dialect/kit` for SvelteKit 3 and from `svelte-dialect`
  for Svelte without Kit. The locale is a rune; `t()`, `formatParts()`,
  `formatNumber()` and `formatDate()` re-render when it changes.
- Messages in [MessageFormat 2](https://messageformat.unicode.org/): plurals and
  selectors, number, currency and date formatting, custom functions. A broken
  message renders its fallback instead of throwing.
- `handle` negotiates the locale on the server for each request, from the URL
  prefix, a cookie and `Accept-Language`, and fills `%dialect.lang%` and
  `%dialect.dir%` in `app.html`. Concurrent requests never share a locale.
- `routing: true` puts the locale in the URL (`/de/about`) through `reroute`,
  with no `[locale]` route folder; `localizeHref` builds links and
  `localizedEntries` (also `svelte-dialect/entries`) lists every page in every
  locale for prerendering.
- Namespaces bundled at build time or loaded on demand with
  `loadTranslations`, from dynamic imports, `fetch` or remote functions.
- `Rich` renders markup in messages (`{#link}…{/link}`) through your snippets.
- The `svelte-dialect` CLI: `typegen` writes a key union with parameter
  types, `check` finds keys missing from a locale, `migrate` converts i18next
  and ICU MessageFormat JSON to MF2.
- `npx sv add svelte-dialect` sets a project up: `src/lib/i18n.ts`, a
  `common.json` per locale, both hooks and the `app.html` attributes.
