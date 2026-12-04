---
title: 'SvelteKit locale routing: /de/about with reroute'
sidebar: Locale in the URL
description: Put the locale in the URL without a [locale] folder - reroute, localizeHref, switching languages, a base path, redirects, and prerendering every language.
---

# Locale in the URL

Without routing, the URL is the same in every language and the locale lives in a cookie. With
`routing: true`, every locale except the default gets a path prefix: `/about` in the default
locale, `/de/about` in German. Each language then has an address of its own that can be shared,
bookmarked and indexed by search engines.

## Turning it on

```ts
// src/lib/i18n.ts
export const { t, handle, reroute, localizeHref, setLocale } = createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	locales: ['en', 'de', 'fr'],
	routing: true
});
```

Then export `reroute` from `src/hooks.ts` and `handle` from `src/hooks.server.ts`, as in
[Setup](./setup.md#5-the-reroute-hook). `reroute` removes the prefix before SvelteKit matches a
route, so `/de/about` renders `src/routes/about/+page.svelte`: there is no `[locale]` folder, and
your routes stay as they are.

The prefix is spelled exactly like the locale. With `locales: ['en-US', 'de-DE']` the addresses are
`/de-DE/about`; for `/de/about`, name the locale `de`. There is no separate mapping to keep in sync.

## Linking

A plain `href="/about"` leaves the current language: it is the default locale's address. Build
internal links with `localizeHref`, which adds the current locale's prefix, or none for the
default locale:

```svelte
<script lang="ts">
	import { localizeHref } from '#lib/i18n.ts';
</script>

<a href={localizeHref('/about')}>About</a>
<a href={localizeHref('/about', 'de')}>Über uns (Deutsch)</a>
```

`localizeHref(path, locale?)` keeps a query string and a hash, removes a prefix the path already
has (so `localizeHref(page.url.pathname, 'de')` switches the language of the current page), and adds
the base path. External URLs, relative paths, `mailto:` and `#hash` links pass through unchanged.
These links are ordinary SvelteKit navigation without a page reload, and the locale follows the
URL on its own.

### The `svelte/no-navigation-without-resolve` lint rule

`eslint-plugin-svelte` asks for every internal link to go through `resolve()` from `$app/paths`.
`resolve()` knows nothing of locale prefixes, so wrapping `localizeHref` in it either loses the
prefix or fails its types. Turn the rule off for files that link with `localizeHref`:

```js
// eslint.config.js
export default [
	// …
	{
		files: ['src/**/*.svelte'],
		rules: { 'svelte/no-navigation-without-resolve': 'off' }
	}
];
```

## Switching the language

`setLocale(locale)` with routing on navigates to the same page under the new prefix, with a full
page load: the server then renders the document in the new language, and the URL, the HTML and
the client agree. It also stores the choice in the cookie. A language switcher is a `<select>`
calling it, see [Setup](./setup.md#a-language-switcher).

To navigate yourself instead, for example with `goto` and state you want to keep, pass
`reload: false`. The locale then changes in place and the URL stays where it is until you move it:

```ts
import { goto } from '$app/navigation';
import { page } from '$app/state';

setLocale('de', { reload: false });
await goto(localizeHref(page.url.pathname, 'de'));
```

## What the URL means

- **A prefix always wins.** `/de/about` is German, whatever the cookie or the browser says: the
  address is an explicit request for that version of the page.
- **The default locale has one address.** With `en` as the default, `/en/about` answers a
  308 redirect to `/about`. This comes from `handle`, so a static host has no such redirect. Only
  page loads are redirected; a `fetch` from your code to `/en/...` gets the content.
- **A bare path is not always the default locale.** `/about` renders the language the cookie names,
  or `Accept-Language` on a server, or the browser language on a static host, and the default
  locale only when none of them names one you offer. The URL stays `/about` either way.

### Redirecting bare paths

`detectOnBarePath: true` sends a visitor to their own language's address instead: a page load of
`/about` whose cookie or `Accept-Language` says German answers 307 to `/de/about`. The redirect is
temporary because the preference may change. Visiting a prefixed address then updates the cookie,
so the next bare visit follows the language last seen. It needs a server (`handle`) and is off by
default, because it changes what a bare URL means: with it off, every page has one stable address
per language.

## Route matching and access checks

`reroute` only decides which route renders; it does not change the URL. `event.url`, the `url` of a
load function and `page.url` all read `/de/admin`, exactly what the browser shows. To know which
route is rendering, use `route.id` (`/admin`), which never has a prefix.

This matters for access checks in hooks: `/de/admin` renders the same route as `/admin`, so a guard
on `event.url.pathname.startsWith('/admin')` lets `/de/admin` through. Check `event.route.id`
instead:

```ts
// src/hooks.server.ts
import type { Handle } from '@sveltejs/kit/hooks';

import { redirect } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { handle as dialect, localizeHref } from '#lib/i18n.ts';

// `locals.user` stands for whatever your auth hook puts there
const guard: Handle = ({ event, resolve }) => {
	if (event.route.id?.startsWith('/admin') && !event.locals.user) {
		redirect(303, localizeHref('/login'));
	}
	return resolve(event);
};

export const handle = sequence(dialect, guard);
```

## Served from a subdirectory

Set `paths.base` as usual. `svelte-dialect/kit` reads it, so the prefix is looked for after the base:
`/docs/de/about` with `base: '/docs'`. `localizeHref` and the redirects include the base.

```ts
// vite.config.ts
sveltekit({ paths: { base: '/docs' } });
```

Outside SvelteKit, pass `base` to `createDialect` yourself.

## Prerendering every language

A static build renders only the pages its crawler reaches, and nothing links to `/de/...` from the
default-locale pages it starts from. List them with `localizedEntries` from
`svelte-dialect/entries`, which can be imported in `vite.config.ts`:

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { localizedEntries } from 'svelte-dialect/entries';

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: adapter({ fallback: '404.html' }),
			prerender: {
				entries: localizedEntries(['/', '/about', '/pricing'], {
					locales: ['en', 'de'],
					defaultLocale: 'en'
				})
			}
		})
	]
});
// entries: ['/', '/de', '/about', '/de/about', '/pricing', '/de/pricing']
```

`'*'` expands to every route without parameters, plus each locale's root, from which the crawler
finds the rest. Entries come back without the base path, because SvelteKit adds it to prerender
entries itself. `createDialect` returns a `localizedEntries(paths)` of its own that uses the
dialect's locales, for code that can import the dialect.

On a static host there is no server to read the cookie or `Accept-Language`: a prerendered `/about`
always contains the default locale, and the browser switches it to the visitor's language after it
loads. Deployment details are on [Deployment](./deploy.md).
