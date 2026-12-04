---
title: Übersetzungen in SvelteKit lazy laden
sidebar: Messages laden
description: Übersetzungen zur Build-Zeit bündeln, in Chunks pro Namespace aufteilen oder per Remote-Funktion oder fetch aus einer API oder Datenbank laden und in einer load-Funktion oder einer Komponente darauf warten.
---

# Messages laden

Messages kommen auf drei Wegen in den Dialekt, die sich frei kombinieren lassen: gebündelt in den
Build, als Chunks, die beim ersten Gebrauch geladen werden, oder über einen eigenen Loader aus einer
API oder Datenbank.

## Gebündelt zur Build-Zeit

```ts
createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en'
});
```

`import.meta.glob` mit `eager: true` liest die Dateien beim Build und bettet sie ein. Keine Anfrage
zur Laufzeit, nichts zu warten: `t()` funktioniert ab dem ersten Rendern. Der Preis: Jede Seite trägt
jede Message jeder Locale mit. Für Strings, die jede Seite braucht (Navigation, Buttons, Fehler), ist
das in Ordnung, für den Rest verschwenderisch.

## Als Chunks

Lass `eager: true` weg, und jede Datei wird ein eigener Chunk, der geladen wird, wenn eine Seite zum
ersten Mal nach seinem Namespace fragt. Beide Globs stehen nebeneinander in `messages`:

```ts
createDialect({
	messages: {
		...import.meta.glob('./messages/**/*.json', { eager: true }),
		...import.meta.glob('./messages-lazy/**/*.json')
	},
	defaultLocale: 'en'
});
```

Ein Besucher lädt dann nur die Namespaces seiner Seiten, in seiner Locale. Bis ein Namespace geladen
ist, erscheinen seine Schlüssel als die Schlüssel selbst, eine Seite, die ihn nutzt, muss also auf
ihn warten, auf einem von zwei Wegen.

### In einer load-Funktion warten

`loadTranslations` lädt Namespaces für die aktuelle Locale und liefert `{ t }`. Eine universelle
load-Funktion darf Funktionen zurückgeben, also reist `t` als Daten zur Seite. Das funktioniert in
jeder SvelteKit-3-App, ohne Compiler-Flags:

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

Die load-Funktion muss universell sein (`+page.ts`), keine Server-load (`+page.server.ts`): Die
Ausgabe einer Server-load wird serialisiert, und eine Funktion lässt sich nicht serialisieren. Um
weitere Daten zurückzugeben, spreize das Ergebnis:
`return { ...(await loadTranslations('billing')), invoices }`.

### In der Komponente warten

Mit `compilerOptions.experimental.async` (Svelte 5.36 oder neuer) wartest du direkt in der
Komponente:

```svelte
<!-- src/routes/dashboard/+page.svelte -->
<script lang="ts">
	import { loadTranslations } from '#lib/i18n.ts';

	const dashboard = await loadTranslations('dashboard');
</script>

<h1>{dashboard.t('dashboard:title')}</h1>
```

Auch das serverseitige Rendern wartet darauf, das HTML kommt also schon übersetzt an.

In beiden Fällen funktionieren `loadTranslations('a')` und `loadTranslations(['a', 'b'])`. Das
zurückgegebene `t` ist dieselbe Funktion, die der Dialekt exportiert; sobald der Namespace geladen
ist, findet also jedes `t()` in der App seine Schlüssel.

## Aus deiner eigenen API

Liegen Messages in einer Datenbank oder einem Übersetzungsdienst, gib dem Dialekt einen `loader`. Er
wird mit Locale und Namespace aufgerufen und liefert die Messages dieses Namespace, verschachtelt
oder flach:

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

Beim serverseitigen Rendern gibt es keine Seite, gegen die eine relative URL aufgelöst werden könnte,
ein `fetch` im Loader braucht also eine absolute.

### Über eine Remote-Funktion

Mit SvelteKit-Remote-Funktionen ruft der Loader eine `query` wie eine lokale Funktion auf: kein
Endpunkt zu schreiben, und die Datenbank bleibt auf dem Server. Das braucht
`kit.experimental.remoteFunctions` und `compilerOptions.experimental.async`:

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

Das Schema ist nicht optional: Eine Remote-Funktion ist ein öffentlicher HTTP-Endpunkt, und die
Argumente kommen aus dem Browser.

### Was der Loader zurückgeben darf

Ein Objekt mit Messages oder ein Modul, dessen `default`-Export eines ist, `() => import('./x.json')`
funktioniert also unverändert. Alles andere, etwa `null` oder ein Array, lässt `loadTranslations` mit
einem [Fehler](./errors.md#laden) scheitern. Gebündelte Namespaces und Lazy-Glob-Einträge haben für
die Dateien, die sie abdecken, Vorrang vor dem Loader; der Loader bekommt den Rest.

## Caching und Aktualisieren

Ein Namespace wird einmal pro Locale geladen und bleibt im Browser für die Lebensdauer der Seite, auf
dem Server für die des Prozesses. Parallele Aufrufe für dieselbe Locale und denselben Namespace
teilen sich einen Loader-Aufruf, hundert gleichzeitige Server-Renderings lösen also eine Anfrage aus,
nicht hundert.

Um geänderte Messages zu übernehmen, übergib `reload: true`. Der Namespace wird neu geladen und
ersetzt den alten, auch Schlüssel, die an der Quelle entfernt wurden:

```ts
await loadTranslations('dashboard', { reload: true });
```

Wechselt die Locale im Browser, wird jeder bisher geladene Namespace auch für die neue Locale
geladen, sodass `t()` nach einem Wechsel weiter funktioniert, ohne dass die Seite selbst etwas neu
lädt.

## Fallbacks für Lazy-Namespaces

Ein Schlüssel, der in der aktuellen Locale fehlt, fällt auf verwandte Locales und dann auf
`defaultLocale` zurück ([Fallbacks](./messages.md#fallbacks)). Damit das klappt, muss der Namespace
der Fallback-Locale ebenfalls geladen sein. `loadTranslations` lädt ihn zusammen mit dem aktuellen,
wenn er aus einem Lazy-Glob kommt; deinen `loader` ruft es für Fallback-Locales nicht auf, um keine
Anfragen auszulösen, um die du nicht gebeten hast. Mit einem Loader liefere vollständige Namespaces
oder mische die Standard-Locale auf deiner Seite in jede Antwort.

## Wenn das Laden fehlschlägt

- Lädt ein Namespace der aktuellen Locale nicht, scheitert `loadTranslations` mit dem Fehler, den
  dein Loader geworfen hat. In einer load-Funktion rendert SvelteKit dann die Fehlerseite; fang den
  Fehler im Loader ab, um stattdessen Schlüssel anzuzeigen.
- Scheitert eine Fallback-Locale oder ein Neuladen nach einem Locale-Wechsel, gibt es nur eine
  Warnung: Die Seite rendert aus dem, was geladen wurde.
- Ein Namespace ganz ohne Quelle, also weder gebündelt noch als Lazy-Glob-Eintrag noch über einen
  Loader, scheitert mit „no loader configured“.

Alle Meldungen stehen unter [Fehler](./errors.md#laden).
