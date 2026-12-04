---
title: 'svelte-dialect errors and warnings: what they mean and what to do'
sidebar: Errors
description: Every warning and error svelte-dialect prints or throws, when it happens, what the page shows, and how to fix or handle it.
---

# Errors and warnings

Rendering never throws: a translation problem shows up as a key or a fallback on the page and a
warning in the console. Only loading a namespace can reject, because a caller is waiting for it.
Every message starts with `svelte-dialect:`, except the formatting warnings MessageFormat prints
itself.

## Messages

| What happens                                     | On the page | Reported                                   |
| ------------------------------------------------ | ----------- | ------------------------------------------ |
| No locale has the key                            | the key     | nothing; `svelte-dialect check` finds it   |
| The message does not compile                     | the key     | `invalid message "<key>" (<locale>)`, once |
| A parameter is missing                           | `{$name}`   | by MessageFormat, on every render          |
| A function is unknown or cannot format its value | `{$name}`   | by MessageFormat, on every render          |

### Missing key

`t('home:titel')` returns `'home:titel'` when neither the current locale, its related locales nor
`defaultLocale` has it. Nothing is logged, because keys that exist only at runtime are allowed.
Run [`svelte-dialect check`](./cli.md#check) in CI to catch keys missing from a locale, and generate
[typed keys](./typed-keys.md) for autocomplete.

### `invalid message "home:title" (de)`

The message source is not valid MessageFormat 2, such as an unclosed `{` or a `.match` without the
`*` variant. The key renders instead, and the warning appears once per message
and locale. The error object after it says what the parser found. Fix the message; to convert
i18next or ICU syntax, use [`svelte-dialect migrate`](./migrate.md).

### Missing parameters, unknown functions, unformattable values

A message that needs `{$name}` called without `name`, a function that is not registered
(`{$name :upper}` without [`functions`](./messages.md#your-own-functions)), or `{$count :number}`
given `'many'` renders the placeholder as `{$name}`, and MessageFormat reports it (in Node as a
process warning such as `Variable not available: $name`). [Strict parameters](./typed-keys.md#strict-parameters) make the
first one a type error.

### Handling them yourself

`onError` receives all of the above except missing keys, instead of the console:

```ts
createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	onError: (error, { key, locale }) => {
		reportToSentry(error, { tags: { key, locale } });
	}
});
```

## Loading

| Message                                                                           | Kind    | When                                                                         |
| --------------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------- |
| `no loader configured, cannot load "<ns>"`                                        | rejects | `loadTranslations` for a namespace with no bundled file, lazy file or loader |
| `loading "<ns>" for "<locale>" must resolve to an object of messages, got <type>` | rejects | the loader resolved to `null`, an array or a primitive                       |
| the loader's own error                                                            | rejects | the loader threw or rejected for the current locale                          |
| `failed to load "<ns>" for "<locale>"`                                            | warns   | a fallback locale, or a reload after a locale switch, failed to load         |

A rejected `loadTranslations` in a load function makes SvelteKit render the error page; in a
component awaited with `experimental.async`, the nearest `<svelte:boundary>` catches it. To render
keys instead of failing, catch inside the loader and return `{}`:

```ts
loader: async ({ locale, namespace }) => {
	try {
		const response = await fetch(`https://cms.example.com/i18n/${locale}/${namespace}.json`);
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		return await response.json();
	} catch (error) {
		reportToSentry(error);
		return {};
	}
};
```

A failed namespace is not cached: the next `loadTranslations` tries again.

## Locale

| Message                                                | When                                          | What happens                          |
| ------------------------------------------------------ | --------------------------------------------- | ------------------------------------- |
| `unknown locale "<locale>", keeping "<current>"`       | `setLocale` with a locale that is not offered | nothing changes, nothing stored       |
| `unknown strategy source "<name>", it will be ignored` | a misspelled name in `strategy`               | the entry is skipped                  |
| `ignoring configure(), <reason>`                       | `configure` with invalid input                | nothing changes                       |
| `a strategy source failed to store "<locale>"`         | a custom source's `set` threw or rejected     | the switch and other sources go ahead |
| `an onLocaleChange listener threw`                     | a listener threw                              | the other listeners still run         |

The reasons `configure` gives:

- `locales must be an array of locale tags`: not an array, or an entry that is not a tag like `en`
  or `de-AT`;
- `defaultLocale must be a locale tag`;
- `defaultLocale "<x>" is not one of [<list>]`: the default is missing from the new list.

## Server

### `node:async_hooks is unavailable, so concurrent requests share one locale slot…`

Printed at the first request on a runtime without `AsyncLocalStorage`. Rendering goes on, but two
requests rendering at the same time can see each other's locale. Enable the runtime's Node
compatibility (for Cloudflare, the `nodejs_compat` flag), see [Deployment](./deploy.md#runtimes).

### Status codes from `handle`

| Status | When                                                                                          |
| ------ | --------------------------------------------------------------------------------------------- |
| 308    | a page load of the default locale's prefix, `/en/about` → `/about`                            |
| 307    | with `detectOnBarePath`, a page load of a bare address whose visitor prefers another locale   |
| 404    | a prefix that is not an offered locale is just an unknown path, as is one `configure` removed |

## CLI

The commands exit with 1 on a problem and print one line to stderr; each command's exit codes are
in the [CLI reference](./cli.md).
