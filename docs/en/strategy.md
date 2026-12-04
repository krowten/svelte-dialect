---
title: 'Locale detection in SvelteKit: URL, cookie, header'
sidebar: Choosing the locale
description: The locale comes from the URL prefix, a cookie, Accept-Language, the browser language or a source of your own, in an order you can change, and each server request keeps its own.
---

# Choosing the locale

## The lookup order

The locale is found by walking a list of sources; the first one that names a locale you offer
wins. The default list:

```ts
strategy: ['url', 'cookie', 'lang', 'header', 'navigator', 'default'];
```

| Source      | Where it looks                          | Where it runs | Notes                                                    |
| ----------- | --------------------------------------- | ------------- | -------------------------------------------------------- |
| `url`       | the path prefix, `/de/about`            | both          | only with `routing: true`                                |
| `cookie`    | the locale cookie, `dialect` by default | both          | also where `setLocale` stores the choice                 |
| `lang`      | `<html lang>` of the loaded page        | browser       | ignored when it equals `defaultLocale`, see below        |
| `header`    | `Accept-Language`                       | server        | the best match, including `de-AT` → `de`, honouring `q=` |
| `navigator` | `navigator.languages`                   | browser       | the same matching as `header`                            |
| `default`   | `defaultLocale`                         | both          | always matches, so sources after it are never consulted  |

Sources that cannot run on the current side are skipped, so one list serves the server and the
browser. A source naming a locale you do not offer, such as a cookie saying `ja`, is ignored and
the next one is asked.

`lang` exists for hydration: the server already decided, and `<html lang>` is where it wrote the
answer. It is ignored when it equals `defaultLocale`, because a prerendered page always says the
default locale, so that value says nothing about the visitor.

## Changing the order

Shorten or reorder the list. Never guess from the browser, only the cookie or the default:

```ts
createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	strategy: ['cookie', 'default']
});
```

A misspelled source name is reported with a warning and skipped.

## A source of your own

Besides the built-in names, an entry can be an object with `get`, `set` or both:

```ts
const saved = {
	get: () => localStorage.getItem('locale'),
	set: (locale: string) => localStorage.setItem('locale', locale)
};

createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	strategy: [saved, 'navigator', 'default']
});
```

- `get` is asked in its turn while the locale is resolved: at startup and after a URL-driven
  navigation, not on every `getLocale()`. It returns a locale or a language list, matched like
  `Accept-Language`, or nothing to pass to the next source. It must be synchronous.
- `set` is called by every `setLocale`, wherever the source sits in the list. It may return a
  promise. A `set` that throws or rejects is logged and does not stop the switch or the other
  sources.
- Custom sources run in the browser only: on the server they cannot see the request.

The type is `CustomLocaleSource`. A setting that arrives asynchronously, such as a desktop app's
settings file, is read before the first render instead; [Desktop apps](./desktop.md) shows how.

## The cookie

The cookie is read and written only while the list has `'cookie'`. Leave it out and nothing
touches cookies, on the server or in the browser. Its shape is the `cookie` option:

```ts
createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	cookie: { name: 'lang', maxAge: 60 * 60 * 24 * 30, domain: 'example.com', secure: true }
});
```

| Field    | Default              | Notes                                              |
| -------- | -------------------- | -------------------------------------------------- |
| `name`   | `'dialect'`          | `cookie: 'lang'` is a shorthand for the name alone |
| `maxAge` | 400 days, in seconds | the longest Chrome keeps a cookie                  |
| `domain` | the current host     | set it to share the choice across subdomains       |
| `secure` | `false`              | send it over HTTPS only                            |

The cookie always has `path=/` and `SameSite=Lax`, and is readable by scripts, because the browser
side reads it too. It holds a locale code and nothing else.

## Caching

When `header` is in the list, responses carry `Vary: Accept-Language`; when `cookie` is,
`Vary: Cookie`. A shared cache or CDN then never serves one visitor's language to another. A
`Vary` header your own endpoint set is kept and extended.

## One locale per request

On the server, `handle` runs each request inside its own `AsyncLocalStorage` context. `t()`,
`getLocale()`, `formatNumber()` and `localizeHref()` anywhere in that request, in load functions,
components, form actions and hooks after `handle`, see that request's locale, even while other
requests in other languages run at the same time.

This needs `node:async_hooks`, which Node, Bun and Deno have, and Cloudflare Workers with the
`nodejs_compat` flag. Where it is missing, the dialect falls back to one shared slot and prints a
warning: concurrent requests can then see each other's language. See [Deployment](./deploy.md).

## Locales decided at runtime

`createDialect` runs when the module is imported, before a settings table or a value read at boot
can be reached. `configure` replaces the offered locales and the default locale afterwards, and
everything that reads them follows: negotiation, `setLocale`, `reroute`, `localizeHref`,
`localizedEntries` and `%dialect.lang%`.

Call it on the server before the first request, and in the browser during startup with the same
values, delivered through page data:

```ts
// src/hooks.server.ts
import { configure, handle as dialect } from '#lib/i18n.ts';
import { loadLocaleSettings } from '#lib/server/settings.ts';

// top-level await: runs once, before the first request
const settings = await loadLocaleSettings();
configure({ defaultLocale: settings.defaultLocale, locales: settings.locales });

export const handle = dialect;
```

```ts
// src/routes/+layout.server.ts
import { loadLocaleSettings } from '#lib/server/settings.ts';

export const load = async () => ({ i18n: await loadLocaleSettings() });
```

```ts
// src/routes/+layout.ts
import type { LayoutLoad } from './$types';

import { configure } from '#lib/i18n.ts';

export const load: LayoutLoad = ({ data }) => {
	configure(data.i18n);
	return data;
};
```

Rules:

- `locales` replaces the list; it is not merged with the old one. Duplicates are dropped.
- `defaultLocale` has to be in the resulting list.
- Every value has to look like a language tag (`en`, `de-AT`, `zh-Hant`, `es-419`).
- A call that breaks a rule changes nothing and logs a warning, so a typo in a settings table
  does not take the site down.
- If the current locale is no longer offered, the dialect switches to the default.

`reroute` runs synchronously before any load function, so it cannot wait for `configure`. A prefix
`configure` removes stops being a route at all and answers 404.
