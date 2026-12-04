---
title: Lazy-loading translations in SvelteKit
sidebar: Loading messages
description: Bundle translations at build time, split them into per-namespace chunks, or load them from an API or a database through remote functions or fetch, and wait for them in a load function or a component.
---

# Loading messages

Messages reach the dialect in three ways, which combine freely: bundled into the build, split into
chunks loaded on first use, or fetched by a loader of your own from an API or a database.

## Bundled at build time

```ts
createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en'
});
```

`import.meta.glob` with `eager: true` reads the files at build time and inlines them. No request at
runtime, nothing to wait for: `t()` works on the first render. The cost is that every page carries
every message of every locale, which is fine for the strings every page needs (navigation, buttons,
errors) and wasteful for the rest.

## Split into chunks

Leave out `eager: true` and each file becomes its own chunk, loaded the first time a page asks for
its namespace. The two globs sit side by side in `messages`:

```ts
createDialect({
	messages: {
		...import.meta.glob('./messages/**/*.json', { eager: true }),
		...import.meta.glob('./messages-lazy/**/*.json')
	},
	defaultLocale: 'en'
});
```

A visitor then downloads only the namespaces their pages use, in their own locale. Until a
namespace has loaded, its keys render as the keys themselves, so a page that uses one has to wait
for it, in one of two ways.

### Wait in a load function

`loadTranslations` loads namespaces for the current locale and resolves to `{ t }`. A universal load
function may return functions, so `t` travels to the page as data. This works in any SvelteKit 3
app, with no compiler flags:

```ts
// src/routes/billing/+page.ts
import type { PageLoad } from './$types';

import { loadTranslations } from '#lib/i18n.ts';

export const load: PageLoad = async () => await loadTranslations('billing');
```

```svelte
<!-- src/routes/billing/+page.svelte -->
<script lang="ts">
	import type { PageProps } from './$types';

	const { data }: PageProps = $props();
</script>

<h1>{data.t('billing:title')}</h1>
```

The load has to be universal (`+page.ts`), not a server load (`+page.server.ts`): server load
output is serialized, and a function cannot be. To return other data too, spread it:
`return { ...(await loadTranslations('billing')), invoices }`.

### Wait in the component

With `compilerOptions.experimental.async` on (Svelte 5.36 or newer), await it right in the
component:

```svelte
<!-- src/routes/dashboard/+page.svelte -->
<script lang="ts">
	import { loadTranslations } from '#lib/i18n.ts';

	const dashboard = await loadTranslations('dashboard');
</script>

<h1>{dashboard.t('dashboard:title')}</h1>
```

Server rendering waits for it too, so the HTML arrives translated.

Either way, `loadTranslations('a')` and `loadTranslations(['a', 'b'])` both work. The `t` it
returns is the same function the dialect exports, so after the namespace has loaded, any `t()` in
the app finds its keys.

## From your own API

When messages live in a database or a translation service, give the dialect a `loader`. It is
called with the locale and the namespace and resolves to that namespace's messages, nested or flat:

```ts
createDialect({
	defaultLocale: 'en',
	// nothing in `messages` to read the locales from, so name them
	locales: ['en', 'de'],
	loader: async ({ locale, namespace }) => {
		const response = await fetch(`https://cms.example.com/i18n/${locale}/${namespace}.json`);
		if (!response.ok) throw new Error(`${response.status} for ${locale}/${namespace}`);
		return response.json();
	}
});
```

During server rendering there is no page to resolve a relative URL against, so a `fetch` in the
loader needs an absolute one.

### Through a remote function

With SvelteKit remote functions, the loader calls a `query` like a local function: no endpoint to
write, and the database stays on the server. This needs `kit.experimental.remoteFunctions` and
`compilerOptions.experimental.async`:

```ts
// src/lib/messages.remote.ts
import * as v from 'valibot';
import { query } from '$app/server';
import { db } from '#lib/server/db.ts';

export const getMessages = query(
	v.object({ locale: v.picklist(['en', 'de']), namespace: v.picklist(['dashboard', 'billing']) }),
	async ({ locale, namespace }) => db.messages(locale, namespace)
);
```

```ts
// src/lib/i18n.ts
import { createDialect } from 'svelte-dialect/kit';
import { getMessages } from '#lib/messages.remote.ts';

export const { t, loadTranslations } = createDialect({
	defaultLocale: 'en',
	locales: ['en', 'de'],
	loader: ({ locale, namespace }) => getMessages({ locale, namespace })
});
```

The schema is not optional: a remote function is a public HTTP endpoint, and the arguments come
from the browser.

### What the loader may return

An object of messages, or a module whose `default` export is one, so `() => import('./x.json')`
works as is. Anything else, such as `null` or an array, rejects `loadTranslations` with an
[error](./errors.md#loading). Bundled namespaces and lazy glob entries win over the loader for the
files they cover; the loader gets the rest.

## Caching and refreshing

A namespace is loaded once per locale and kept for the life of the page in the browser, and of the
process on the server. Concurrent calls for the same locale and namespace share one loader call,
so a hundred simultaneous server renders cause one request, not a hundred.

To pick up changed messages, pass `reload: true`. The namespace is fetched again and replaces the
old one, keys removed upstream included:

```ts
await loadTranslations('dashboard', { reload: true });
```

When the locale changes in the browser, every namespace loaded so far is loaded for the new
locale too, so `t()` keeps working after a switch without the page loading anything again.

## Fallbacks for lazy namespaces

A key missing from the current locale falls back to related locales and then to `defaultLocale`
([Fallbacks](./messages.md#fallbacks)). For that to work, the fallback locale's namespace has to be
loaded as well. `loadTranslations` loads it along with the current one when it comes from a lazy
glob; it does not call your `loader` for fallback locales, to avoid requests you did not ask for.
With a loader, return complete namespaces, or merge the default locale into each response on
your side.

## When loading fails

- A namespace of the current locale that fails to load rejects `loadTranslations` with the error
  your loader threw. In a load function, SvelteKit then renders the error page; catch it inside
  the loader to degrade to keys instead.
- A fallback locale or a refetch after a locale switch that fails only logs a warning: the page
  renders from what did load.
- A namespace with no source at all, neither bundled, nor a lazy glob entry, nor a loader, rejects
  with “no loader configured”.

All messages are listed on [Errors](./errors.md#loading).
