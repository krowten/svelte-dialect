---
title: Set up i18n in SvelteKit or Svelte 5
sidebar: Setup
description: Install svelte-dialect, add handle and reroute, render the first translated line and a language switcher, in SvelteKit or in a plain Vite + Svelte app.
---

# Setup

This page takes a SvelteKit 3 app from nothing to two languages, with the locale in the URL and a
language switcher. [Without SvelteKit](#without-sveltekit) covers plain Vite + Svelte apps.

Requirements: Svelte 5, Node.js 22.17 or newer (or Bun), and SvelteKit 3 for everything that runs
on a server: locale routing, `handle` and server-side rendering in the visitor's language.

## Set up with the Svelte CLI

<!-- steps -->

1. Create an app, or skip this step in an existing SvelteKit 3 project:

   ```sh
   npx sv create my-app --template minimal --types ts
   cd my-app
   ```

2. Add svelte-dialect:

   ```sh
   npx sv add svelte-dialect
   ```

   It asks for your locales (the first one is the default) and whether the locale goes in the URL.
   To skip the questions, pass the answers inline:
   `npx sv add svelte-dialect=locales:en,de+routing:yes`.

3. Render a message, and start the dev server with `npm run dev`:

   ```svelte
   <!-- src/routes/+page.svelte -->
   <script lang="ts">
   	import { t } from '#lib/i18n.ts';
   </script>

   <p>{t('common:greeting', { name: 'world' })}</p>
   ```

   `/` reads “Hello, world!”. Translate `src/lib/messages/de/common.json` and `/de` reads the German
   line.

<!-- /steps -->

What the add-on did:

- added `svelte-dialect` to `dependencies`;
- wrote `src/lib/i18n.ts`, which creates the dialect (step 3 of the manual setup below);
- wrote `src/lib/messages/<locale>/common.json` for every locale, with one greeting to translate;
- exported `handle` from `src/hooks.server.ts`, wrapping a `handle` you already have in
  `sequence()`, and, with the locale in the URL, `reroute` from `src/hooks.ts`;
- added `lang="%dialect.lang%"` and `dir="%dialect.dir%"` to the `<html>` tag in `src/app.html`.

An existing `src/lib/i18n.ts` or message file is left alone; existing hooks and `app.html` are
edited in place. Running it again changes nothing. The add-on also works in a Svelte project
without SvelteKit: it then writes `src/lib/i18n.ts` and the message files only.

## Set up by hand

The same result, one file at a time.

### 1. Install

```sh
npm install svelte-dialect
```

### 2. Write a message

One JSON file per locale and namespace: `src/lib/messages/<locale>/<namespace>.json`. Values are
[MessageFormat 2](./messages.md).

```json
// src/lib/messages/en/common.json
{ "greeting": "Hello, {$name}!" }
```

```json
// src/lib/messages/de/common.json
{ "greeting": "Hallo, {$name}!" }
```

### 3. Create the dialect

Once, in `src/lib/i18n.ts`. `routing: true` puts every locale but the default under a URL prefix;
leave it out to keep URLs as they are and remember the locale in a cookie only.

```ts
// src/lib/i18n.ts
import { createDialect } from 'svelte-dialect/kit';

export const { t, setLocale, getLocale, locales, localizeHref, handle, reroute } = createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	routing: true
});
```

The locales come from the folder names under `messages/`; pass `locales: ['en', 'de']` to state
them explicitly. Every option is in the [API reference](./api.md#options).

### 4. The `handle` hook

SvelteKit calls `handle` on every request. It picks the locale (the URL prefix, then the cookie,
then `Accept-Language`, see [Choosing the locale](./strategy.md)), renders the page in it and
fills the `<html>` placeholders below.

```ts
// src/hooks.server.ts
import type { Handle } from '@sveltejs/kit/hooks';

import { handle as dialect } from '#lib/i18n.ts';

export const handle: Handle = dialect;
```

With other hooks, chain them with `sequence` from `@sveltejs/kit/hooks`:
`export const handle = sequence(dialect, auth)`.

### 5. The `reroute` hook

Only with `routing: true`. It goes in `src/hooks.ts`, which runs on both server and client, not in
`hooks.server.ts`. It removes the prefix before SvelteKit matches a route, so `/de/about` renders
`src/routes/about/+page.svelte` without a `[locale]` folder.

```ts
// src/hooks.ts
import type { Reroute } from '@sveltejs/kit/hooks';

import { reroute as dialect } from '#lib/i18n.ts';

export const reroute: Reroute = dialect;
```

### 6. The document

`handle` replaces both placeholders with the locale and its writing direction.

```html
<!-- src/app.html -->
<!doctype html>
<html lang="%dialect.lang%" dir="%dialect.dir%">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		%sveltekit.head%
	</head>
	<body data-sveltekit-preload-data="hover">
		<div style="display: contents">%sveltekit.body%</div>
	</body>
</html>
```

Only the two attributes of `<html>` are new; keep the rest of your `app.html` as it is.

### 7. Render a message

```svelte
<!-- src/routes/+page.svelte -->
<script lang="ts">
	import { t } from '#lib/i18n.ts';
</script>

<p>{t('common:greeting', { name: 'world' })}</p>
```

A key is `namespace:path`: the file name, a colon, then the key inside the file. `t()` is reactive:
whatever renders it re-renders when the locale changes.

## A language switcher

`setLocale` switches the locale and remembers it in the cookie. With `routing: true` it also
navigates to the same page under the new prefix, with a full page load, so the server renders the
new language and the URL, the document and the client agree.

```svelte
<!-- src/lib/LocaleSwitcher.svelte -->
<script lang="ts">
	import { getLocale, locales, setLocale } from '#lib/i18n.ts';

	// every language in its own name: "Deutsch", not "German"
	const nameOf = (locale: string) =>
		new Intl.DisplayNames([locale], { type: 'language' }).of(locale) ?? locale;
</script>

<label>
	Language
	<select value={getLocale()} onchange={(event) => setLocale(event.currentTarget.value)}>
		{#each locales as locale (locale)}
			<option value={locale} lang={locale}>{nameOf(locale)}</option>
		{/each}
	</select>
</label>
```

Render it in `src/routes/+layout.svelte`. Links between your pages go through `localizeHref` so
they keep the prefix: `<a href={localizeHref('/about')}>`. See [Linking](./routing.md#linking).

## Without SvelteKit

In a plain Vite + Svelte app, import from the root entry. There are no hooks and no `app.html`
placeholders; the dialect sets `<html lang>` and `dir` itself in the browser.

```ts
// src/lib/i18n.ts
import { createDialect } from 'svelte-dialect';

export const { t, setLocale, getLocale, locales } = createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en'
});
```

The locale comes from the cookie that `setLocale` writes, then from the browser language. Messages,
`t()`, [`Rich`](./rich-text.md), [lazy namespaces](./sources.md) and [typed keys](./typed-keys.md)
work as in a Kit app. What needs a server or Kit's router does not exist here: `handle`,
`reroute`, locale routing and `localizeHref` prefixes.

The package ships Svelte source with runes, so it resolves only through the `svelte` export
condition, which `@sveltejs/vite-plugin-svelte` sets. Tooling that loads it without the Svelte
plugin, such as a Vitest `node` project, reports it as unresolvable: add the plugin there or
`resolve: { conditions: ['svelte'] }`. Type-only imports need nothing.

## Next

- [Message files](./messages.md): plurals, numbers, dates and what a broken message does.
- [Locale in the URL](./routing.md): prefixes, links and prerendering.
- [Typed keys](./typed-keys.md): autocomplete and type errors for keys and parameters.
