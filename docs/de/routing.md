---
title: 'SvelteKit-Locale-Routing: /de/about mit reroute'
sidebar: Locale in der URL
description: Die Locale ohne [locale]-Ordner in die URL legen - reroute, localizeHref, Sprachwechsel, ein Basispfad, Weiterleitungen und das Vorrendern jeder Sprache.
---

# Locale in der URL

Ohne Routing ist die URL in jeder Sprache gleich, und die Locale steht in einem Cookie. Mit
`routing: true` bekommt jede Locale außer der Standard-Locale ein Pfad-Präfix: `/about` in der
Standard-Locale, `/de/about` auf Deutsch. Jede Sprache hat dann eine eigene Adresse, die sich teilen,
als Lesezeichen speichern und von Suchmaschinen indexieren lässt.

## Einschalten

```ts
// src/lib/i18n.ts
export const { t, handle, reroute, localizeHref, setLocale } = createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	locales: ['en', 'de', 'fr'],
	routing: true
});
```

Dann exportierst du `reroute` aus `src/hooks.ts` und `handle` aus `src/hooks.server.ts`, wie unter
[Einrichtung](./setup.md#5-der-hook-reroute). `reroute` entfernt das Präfix, bevor SvelteKit eine
Route sucht, sodass `/de/about` `src/routes/about/+page.svelte` rendert: Es gibt keinen
`[locale]`-Ordner, und deine Routen bleiben, wie sie sind.

Das Präfix wird genau wie die Locale geschrieben. Mit `locales: ['en-US', 'de-DE']` lauten die
Adressen `/de-DE/about`; für `/de/about` nennst du die Locale `de`. Es gibt keine zweite Zuordnung,
die synchron gehalten werden müsste.

## Links

Ein einfaches `href="/about"` verlässt die aktuelle Sprache: Es ist die Adresse der
Standard-Locale. Baue interne Links mit `localizeHref`, das das Präfix der aktuellen Locale
hinzufügt, bei der Standard-Locale keines:

```svelte
<script lang="ts">
	import { localizeHref } from '#lib/i18n.ts';
</script>

<a href={localizeHref('/about')}>About</a>
<a href={localizeHref('/about', 'de')}>Über uns (Deutsch)</a>
```

`localizeHref(path, locale?)` behält Query-String und Hash, entfernt ein Präfix, das der Pfad schon
hat (so wechselt `localizeHref(page.url.pathname, 'de')` die Sprache der aktuellen Seite), und fügt
den Basispfad hinzu. Externe URLs, relative Pfade, `mailto:` und `#hash`-Links bleiben unverändert.
Solche Links sind normale SvelteKit-Navigation ohne Neuladen der Seite, und die Locale folgt der URL
von selbst.

### Die Lint-Regel `svelte/no-navigation-without-resolve`

`eslint-plugin-svelte` verlangt, dass jeder interne Link durch `resolve()` aus `$app/paths` geht.
`resolve()` kennt keine Locale-Präfixe, wer `localizeHref` darin einwickelt, verliert also das Präfix
oder bekommt Typfehler. Schalte die Regel für Dateien ab, die mit `localizeHref` verlinken:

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

## Die Sprache wechseln

`setLocale(locale)` navigiert mit eingeschaltetem Routing per vollständigem Seitenaufruf zur selben
Seite unter dem neuen Präfix: Der Server rendert das Dokument dann in der neuen Sprache, und URL,
HTML und Client stimmen überein. Die Wahl speichert es außerdem im Cookie. Ein Sprachumschalter ist
ein `<select>`, das es aufruft, siehe [Einrichtung](./setup.md#sprachumschalter).

Willst du selbst navigieren, etwa mit `goto` und Zustand, den du behalten möchtest, übergib
`reload: false`. Die Locale wechselt dann an Ort und Stelle, und die URL bleibt, wo sie ist, bis du
sie bewegst:

```ts
import { goto } from '$app/navigation';
import { page } from '$app/state';

setLocale('de', { reload: false });
await goto(localizeHref(page.url.pathname, 'de'));
```

## Was die URL bedeutet

- **Ein Präfix gewinnt immer.** `/de/about` ist Deutsch, egal was Cookie oder Browser sagen: Die
  Adresse ist eine ausdrückliche Anfrage nach dieser Version der Seite.
- **Die Standard-Locale hat eine Adresse.** Mit `en` als Standard antwortet `/en/about` mit einer
  308-Weiterleitung auf `/about`. Das macht `handle`, ein statischer Host hat diese Weiterleitung
  also nicht. Weitergeleitet werden nur Seitenaufrufe; ein `fetch` aus deinem Code auf `/en/...`
  bekommt den Inhalt.
- **Ein Pfad ohne Präfix ist nicht immer die Standard-Locale.** `/about` rendert die Sprache, die das
  Cookie nennt, oder `Accept-Language` auf einem Server, oder die Browsersprache auf einem statischen
  Host, und die Standard-Locale nur, wenn keine davon eine angebotene Locale nennt. Die URL bleibt in
  jedem Fall `/about`.

### Bare Pfade umleiten

`detectOnBarePath: true` schickt einen Besucher stattdessen auf die Adresse seiner Sprache: Ein
Seitenaufruf von `/about`, dessen Cookie oder `Accept-Language` Deutsch sagt, antwortet mit 307 auf
`/de/about`. Die Weiterleitung ist vorübergehend, weil sich die Vorliebe ändern kann. Ein Besuch einer
Adresse mit Präfix aktualisiert danach das Cookie, sodass der nächste Aufruf ohne Präfix der zuletzt
gesehenen Sprache folgt. Das braucht einen Server (`handle`) und ist standardmäßig aus, weil es
ändert, was eine URL ohne Präfix bedeutet: Ohne die Option hat jede Seite pro Sprache eine stabile
Adresse.

## Routenabgleich und Zugriffsprüfungen

`reroute` entscheidet nur, welche Route rendert; die URL ändert es nicht. `event.url`, die `url`
einer load-Funktion und `page.url` lauten alle `/de/admin`, genau wie im Browser. Welche Route
rendert, verrät `route.id` (`/admin`), das nie ein Präfix hat.

Das zählt bei Zugriffsprüfungen in Hooks: `/de/admin` rendert dieselbe Route wie `/admin`, eine
Prüfung auf `event.url.pathname.startsWith('/admin')` lässt `/de/admin` also durch. Prüfe stattdessen
`event.route.id`:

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

## In einem Unterverzeichnis

Setze `paths.base` wie gewohnt. `svelte-dialect/kit` liest es selbst, das Präfix wird also nach dem
Basispfad gesucht: `/docs/de/about` mit `base: '/docs'`. `localizeHref` und die Weiterleitungen
enthalten den Basispfad.

```ts
// vite.config.ts
sveltekit({ paths: { base: '/docs' } });
```

Außerhalb von SvelteKit übergibst du `base` selbst an `createDialect`.

## Alle Sprachen vorrendern

Ein statischer Build rendert nur die Seiten, die sein Crawler erreicht, und von den Seiten der
Standard-Locale, mit denen er beginnt, verlinkt nichts auf `/de/...`. Liste sie mit
`localizedEntries` aus `svelte-dialect/entries` auf, das sich in `vite.config.ts` importieren lässt:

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

`'*'` steht für jede Route ohne Parameter, dazu kommt die Wurzel jeder Locale, von der aus der
Crawler den Rest findet. Die Einträge kommen ohne Basispfad zurück, weil SvelteKit ihn den
Prerender-Einträgen selbst voranstellt. `createDialect` liefert ein eigenes
`localizedEntries(paths)`, das die Locales des Dialekts verwendet, für Code, der den Dialekt
importieren kann.

Auf einem statischen Host gibt es keinen Server, der Cookie oder `Accept-Language` lesen könnte: Ein
vorgerendertes `/about` enthält immer die Standard-Locale, und der Browser wechselt nach dem Laden in
die Sprache des Besuchers. Details stehen unter [Deployment](./deploy.md).
