---
title: i18n in SvelteKit oder Svelte 5 einrichten
sidebar: Einrichtung
description: svelte-dialect installieren, handle und reroute einbinden, die erste übersetzte Zeile und einen Sprachumschalter rendern, in SvelteKit oder in einer reinen Vite + Svelte-App.
---

# Einrichtung

Diese Seite bringt eine SvelteKit-3-App von null auf zwei Sprachen, mit der Locale in der URL und
einem Sprachumschalter. Reine Vite + Svelte-Apps beschreibt der Abschnitt
[Ohne SvelteKit](#ohne-sveltekit).

Voraussetzungen: Svelte 5, Node.js 22.17 oder neuer (oder Bun) und SvelteKit 3 für alles, was auf
einem Server läuft: Locale-Routing, `handle` und serverseitiges Rendern in der Sprache des Besuchers.

## Einrichtung mit der Svelte-CLI

<!-- steps -->

1. Lege eine App an, oder überspringe diesen Schritt in einem bestehenden SvelteKit-3-Projekt:

   ```sh
   npx sv create my-app --template minimal --types ts
   cd my-app
   ```

2. Füge svelte-dialect hinzu:

   ```sh
   npx sv add svelte-dialect
   ```

   Der Befehl fragt nach deinen Locales (die erste ist die Standard-Locale) und ob die Locale in die
   URL kommt. Ohne Rückfragen geht es, wenn du die Antworten direkt mitgibst:
   `npx sv add svelte-dialect=locales:en,de+routing:yes`.

3. Rendere eine Message und starte den Dev-Server mit `npm run dev`:

   ```svelte
   <!-- src/routes/+page.svelte -->
   <script lang="ts">
   	import { t } from '#lib/i18n.ts';
   </script>

   <p>{t('common:greeting', { name: 'world' })}</p>
   ```

   Auf `/` steht „Hello, world!“. Übersetze `src/lib/messages/de/common.json`, und auf `/de` steht
   die deutsche Zeile.

<!-- /steps -->

Was das Add-on getan hat:

- `svelte-dialect` zu den `dependencies` hinzugefügt;
- `src/lib/i18n.ts` angelegt, die den Dialekt erzeugt (Schritt 3 der manuellen Einrichtung unten);
- `src/lib/messages/<locale>/common.json` für jede Locale angelegt, mit einer Begrüßung zum
  Übersetzen;
- `handle` aus `src/hooks.server.ts` exportiert, wobei ein vorhandenes `handle` in `sequence()`
  eingewickelt wird, und mit der Locale in der URL auch `reroute` aus `src/hooks.ts`;
- `lang="%dialect.lang%"` und `dir="%dialect.dir%"` zum `<html>`-Tag in `src/app.html` hinzugefügt.

Eine vorhandene `src/lib/i18n.ts` oder Message-Datei bleibt unberührt; vorhandene Hooks und
`app.html` werden an Ort und Stelle bearbeitet. Ein zweiter Lauf ändert nichts. Das Add-on
funktioniert auch in einem Svelte-Projekt ohne SvelteKit: Dann legt es nur `src/lib/i18n.ts` und die
Message-Dateien an.

## Manuelle Einrichtung

Dasselbe Ergebnis, Datei für Datei.

### 1. Installieren

```sh
npm install svelte-dialect
```

### 2. Eine Message schreiben

Eine JSON-Datei pro Locale und Namespace: `src/lib/messages/<locale>/<namespace>.json`. Die Werte
sind [MessageFormat 2](./messages.md).

```json
// src/lib/messages/en/common.json
{ "greeting": "Hello, {$name}!" }
```

```json
// src/lib/messages/de/common.json
{ "greeting": "Hallo, {$name}!" }
```

### 3. Den Dialekt erzeugen

Einmal, in `src/lib/i18n.ts`. `routing: true` legt jede Locale außer der Standard-Locale unter ein
URL-Präfix; ohne diese Option bleiben die Adressen, wie sie sind, und die Locale wird nur in einem
Cookie gespeichert.

```ts
// src/lib/i18n.ts
import { createDialect } from 'svelte-dialect/kit';

export const { t, setLocale, getLocale, locales, localizeHref, handle, reroute } = createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	routing: true
});
```

Die Locales kommen aus den Ordnernamen unter `messages/`; mit `locales: ['en', 'de']` legst du sie
ausdrücklich fest. Alle Optionen stehen in der [API-Referenz](./api.md#optionen).

### 4. Der Hook `handle`

SvelteKit ruft `handle` bei jeder Anfrage auf. Er wählt die Locale (das URL-Präfix, dann das Cookie,
dann `Accept-Language`, siehe [Locale auswählen](./strategy.md)), rendert die Seite darin und füllt
die Platzhalter in `<html>` aus Schritt 6.

```ts
// src/hooks.server.ts
import type { Handle } from '@sveltejs/kit/hooks';

import { handle as dialect } from '#lib/i18n.ts';

export const handle: Handle = dialect;
```

Mit weiteren Hooks verkettest du sie über `sequence` aus `@sveltejs/kit/hooks`:
`export const handle = sequence(dialect, auth)`.

### 5. Der Hook `reroute`

Nur mit `routing: true`. Er gehört in `src/hooks.ts`, das auf Server und Client läuft, nicht in
`hooks.server.ts`. Er entfernt das Präfix, bevor SvelteKit eine Route sucht, sodass `/de/about`
`src/routes/about/+page.svelte` rendert, ganz ohne `[locale]`-Ordner.

```ts
// src/hooks.ts
import type { Reroute } from '@sveltejs/kit/hooks';

import { reroute as dialect } from '#lib/i18n.ts';

export const reroute: Reroute = dialect;
```

### 6. Das Dokument

`handle` ersetzt beide Platzhalter durch die Locale und ihre Schreibrichtung.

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

Neu sind nur die beiden Attribute von `<html>`; den Rest deiner `app.html` lässt du, wie er ist.

### 7. Eine Message rendern

```svelte
<!-- src/routes/+page.svelte -->
<script lang="ts">
	import { t } from '#lib/i18n.ts';
</script>

<p>{t('common:greeting', { name: 'world' })}</p>
```

Ein Schlüssel ist `namespace:path`: der Dateiname, ein Doppelpunkt, dann der Schlüssel in der Datei.
`t()` ist reaktiv: Alles, was es rendert, wird beim Wechsel der Locale neu gerendert.

## Sprachumschalter

`setLocale` wechselt die Locale und merkt sie sich im Cookie. Mit `routing: true` navigiert es
außerdem mit einem vollständigen Seitenaufruf zur selben Seite unter dem neuen Präfix, sodass der
Server die neue Sprache rendert und URL, Dokument und Client übereinstimmen.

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

Rendere ihn in `src/routes/+layout.svelte`. Links zwischen deinen Seiten baust du mit
`localizeHref`, damit sie das Präfix behalten: `<a href={localizeHref('/about')}>`. Siehe
[Links](./routing.md#links).

## Ohne SvelteKit

In einer reinen Vite + Svelte-App importierst du aus dem Haupteinstieg. Es gibt keine Hooks und
keine Platzhalter in `app.html`; `<html lang>` und `dir` setzt der Dialekt im Browser selbst.

```ts
// src/lib/i18n.ts
import { createDialect } from 'svelte-dialect';

export const { t, setLocale, getLocale, locales } = createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en'
});
```

Die Locale kommt aus dem Cookie, das `setLocale` schreibt, dann aus der Browsersprache. Messages,
`t()`, [`Rich`](./rich-text.md), [Lazy-Namespaces](./sources.md) und
[typisierte Schlüssel](./typed-keys.md) funktionieren wie in einer Kit-App. Was einen Server oder
Kits Router braucht, gibt es hier nicht: `handle`, `reroute`, Locale-Routing und Präfixe in
`localizeHref`.

Das Paket liefert Svelte-Quellcode mit Runes aus und wird daher nur über die Export-Bedingung
`svelte` aufgelöst, die `@sveltejs/vite-plugin-svelte` setzt. Werkzeuge, die es ohne das
Svelte-Plugin laden, etwa ein Vitest-Projekt mit `node`-Umgebung, melden es als nicht auflösbar:
Füge dort das Plugin oder `resolve: { conditions: ['svelte'] }` hinzu. Reine Typ-Importe brauchen
nichts.

## Weiter

- [Message-Dateien](./messages.md): Plural, Zahlen, Datumsangaben und was eine kaputte Message tut.
- [Locale in der URL](./routing.md): Präfixe, Links und Vorrendern.
- [Typisierte Schlüssel](./typed-keys.md): Autovervollständigung und Typfehler für Schlüssel und
  Parameter.
