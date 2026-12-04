---
title: Svelte i18n recipes - SEO, hreflang, user preference, server code
sidebar: Recipes
description: Translated titles and descriptions, canonical and hreflang links, a multilingual sitemap, saving a signed-in user's language, and using the locale in server code.
---

# Recipes

## Titles, descriptions and hreflang

Put the title and description of each page in messages, and announce the other languages of the
page to search engines with `hreflang` links. With [routing](./routing.md), every language has its
own address:

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
	import { page } from '$app/state';
	import { getLocale, locales, localizeHref, t } from '#lib/i18n.ts';

	const { children } = $props();

	// hreflang and canonical URLs have to be absolute
	const urlIn = (locale: string) =>
		new URL(localizeHref(page.url.pathname, locale), page.url.origin).href;
</script>

<svelte:head>
	<link rel="canonical" href={urlIn(getLocale())} />
	{#each locales as locale (locale)}
		<link rel="alternate" hreflang={locale} href={urlIn(locale)} />
	{/each}
	<link rel="alternate" hreflang="x-default" href={urlIn('en')} />
</svelte:head>

{@render children()}
```

```svelte
<!-- src/routes/pricing/+page.svelte -->
<svelte:head>
	<title>{t('pricing:meta.title')}</title>
	<meta name="description" content={t('pricing:meta.description')} />
</svelte:head>
```

`x-default` names the page for visitors whose language you do not offer; use your default
locale. In a prerendered build, `page.url.origin` is the origin SvelteKit prerenders with: set it
to your public one with `paths: { origin: 'https://example.com' }` in the `sveltekit()` options.

## A sitemap with every language

A prerendered endpoint lists every page in every language:

```ts
// src/routes/sitemap.xml/+server.ts
import { locales, localizeHref } from '#lib/i18n.ts';

export const prerender = true;

const ORIGIN = 'https://example.com';
const PAGES = ['/', '/pricing', '/about'];

export const GET = () => {
	const urls = PAGES.flatMap((path) =>
		locales.map((locale) => `<url><loc>${ORIGIN}${localizeHref(path, locale)}</loc></url>`)
	);
	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`,
		{ headers: { 'content-type': 'application/xml' } }
	);
};
```

Nothing links to `/sitemap.xml`, so add it to `prerender.entries` next to the
[localized entries](./routing.md#prerendering-every-language).

## Saving a signed-in user's language

Store the language with the account, and put it in the locale cookie when the user signs in or
changes it, from the server. The next request's `handle` reads the cookie like any other:

```ts
// src/routes/settings/+page.server.ts
import type { Actions } from './$types';

import { fail, redirect } from '@sveltejs/kit';
import { locales, localizeHref } from '#lib/i18n.ts';
import { saveUserLocale } from '#lib/server/users.ts';

export const actions: Actions = {
	language: async ({ request, cookies, locals }) => {
		const locale = String((await request.formData()).get('locale'));
		if (!locales.includes(locale)) return fail(400, { locale });

		await saveUserLocale(locals.user.id, locale);
		// same name and shape as the dialect's own cookie; scripts must be able to read it
		cookies.set('dialect', locale, {
			path: '/',
			maxAge: 60 * 60 * 24 * 400,
			sameSite: 'lax',
			httpOnly: false
		});
		redirect(303, localizeHref('/settings', locale));
	}
};
```

The form works without JavaScript, and the redirect lands on the settings page in the new
language. Use the cookie name you configured, if not the default `dialect`. The cookie has to be in
the [strategy](./strategy.md#the-lookup-order), which it is by default.

## The locale in server code

Inside a request that went through `handle`, server code sees that request's locale: `t()`,
`getLocale()`, `formatNumber()` and `formatDate()` in a server load, a form action, an endpoint or
a later hook all answer in the visitor's language.

```ts
// src/routes/orders/+page.server.ts
import type { PageServerLoad } from './$types';

import { formatNumber, getLocale, t } from '#lib/i18n.ts';

export const load: PageServerLoad = () => ({
	locale: getLocale(),
	heading: t('orders:title'),
	total: formatNumber(1234.5, { style: 'currency', currency: 'EUR' })
});
```

Outside a request there is no visitor: in a background job or at module level, the dialect answers
in `defaultLocale`. There is no way yet to format a message in a locale other than the current
one, for example an email to a user in their saved language from a queue worker; do that inside a
request in that user's locale, or keep those templates outside the dialect.

## Sending the locale to your API

Read it at the time of the call; there is nothing to subscribe to:

```ts
import { getLocale } from '#lib/i18n.ts';

export const api = (path: string, init: RequestInit = {}) =>
	fetch(`https://api.example.com${path}`, {
		...init,
		headers: { ...init.headers, 'accept-language': getLocale() }
	});
```

For code that has to act on a change rather than read the value, such as keeping other windows in
step, use `onLocaleChange`:

```ts
import { onLocaleChange, setLocale } from '#lib/i18n.ts';

const channel = new BroadcastChannel('locale');
onLocaleChange((locale) => channel.postMessage(locale));
channel.onmessage = (event) => setLocale(event.data, { persist: false });
```

## A language name in its own language

`Intl.DisplayNames` names a language in that language, so every visitor finds theirs in a menu:

```ts
const nameOf = (locale: string) =>
	new Intl.DisplayNames([locale], { type: 'language' }).of(locale) ?? locale;

nameOf('de'); // "Deutsch"
nameOf('ru'); // "русский"
```
