---
title: Svelte-i18n-Rezepte - SEO, hreflang, Nutzersprache, Server-Code
sidebar: Rezepte
description: Übersetzte Titel und Beschreibungen, canonical- und hreflang-Links, eine mehrsprachige Sitemap, die Sprache angemeldeter Nutzer speichern und die Locale in Server-Code nutzen.
---

# Rezepte

## Titel, Beschreibungen und hreflang

Leg Titel und Beschreibung jeder Seite in Messages ab und kündige Suchmaschinen die anderen
Sprachversionen der Seite mit `hreflang`-Links an. Mit [Routing](./routing.md) hat jede Sprache ihre
eigene Adresse:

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

`x-default` nennt die Seite für Besucher, deren Sprache du nicht anbietest; nimm deine
Standard-Locale. In einem vorgerenderten Build ist `page.url.origin` der Origin, mit dem SvelteKit
vorrendert: Setze deinen öffentlichen mit `paths: { origin: 'https://example.com' }` in den Optionen
von `sveltekit()`.

## Eine Sitemap mit jeder Sprache

Ein vorgerenderter Endpunkt listet jede Seite in jeder Sprache auf:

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

Nichts verlinkt auf `/sitemap.xml`, füge es also neben den
[lokalisierten Einträgen](./routing.md#alle-sprachen-vorrendern) zu `prerender.entries` hinzu.

## Die Sprache angemeldeter Nutzer speichern

Speichere die Sprache am Konto und leg sie vom Server aus ins Locale-Cookie, wenn der Nutzer sich
anmeldet oder sie ändert. Das `handle` der nächsten Anfrage liest das Cookie wie jedes andere:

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

Das Formular funktioniert ohne JavaScript, und die Weiterleitung landet auf der Einstellungsseite in
der neuen Sprache. Nimm den Cookie-Namen, den du konfiguriert hast, falls es nicht der Standard
`dialect` ist. Das Cookie muss in der [Strategie](./strategy.md#suchreihenfolge) stehen, was es
standardmäßig tut.

## Die Locale in Server-Code

Innerhalb einer Anfrage, die durch `handle` gegangen ist, sieht Server-Code die Locale dieser
Anfrage: `t()`, `getLocale()`, `formatNumber()` und `formatDate()` antworten in einer Server-load,
einer Form-Action, einem Endpunkt oder einem späteren Hook in der Sprache des Besuchers.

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

Außerhalb einer Anfrage gibt es keinen Besucher: In einem Hintergrundjob oder auf Modulebene antwortet
der Dialekt in `defaultLocale`. Eine Message in einer anderen als der aktuellen Locale zu formatieren
geht noch nicht, etwa eine E-Mail an einen Nutzer in seiner gespeicherten Sprache aus einem
Queue-Worker; mach das innerhalb einer Anfrage in der Locale dieses Nutzers, oder halte solche
Vorlagen außerhalb des Dialekts.

## Die Locale an deine API schicken

Lies sie zum Zeitpunkt des Aufrufs; es gibt nichts zu abonnieren:

```ts
import { getLocale } from '#lib/i18n.ts';

export const api = (path: string, init: RequestInit = {}) =>
	fetch(`https://api.example.com${path}`, {
		...init,
		headers: { ...init.headers, 'accept-language': getLocale() }
	});
```

Für Code, der auf einen Wechsel reagieren muss, statt den Wert zu lesen, etwa um andere Fenster
synchron zu halten, nimm `onLocaleChange`:

```ts
import { onLocaleChange, setLocale } from '#lib/i18n.ts';

const channel = new BroadcastChannel('locale');
onLocaleChange((locale) => channel.postMessage(locale));
channel.onmessage = (event) => setLocale(event.data, { persist: false });
```

## Ein Sprachname in seiner eigenen Sprache

`Intl.DisplayNames` nennt eine Sprache in dieser Sprache, sodass jeder Besucher seine in einem Menü
findet:

```ts
const nameOf = (locale: string) =>
	new Intl.DisplayNames([locale], { type: 'language' }).of(locale) ?? locale;

nameOf('de'); // "Deutsch"
nameOf('ru'); // "русский"
```
