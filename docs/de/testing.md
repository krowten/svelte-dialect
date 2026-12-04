---
title: Eine übersetzte Svelte-App testen
sidebar: Testen
description: Unit-Tests für Komponenten mit Übersetzungen und für die Locale-Erkennung in handle, End-to-End-Tests in einer festen Sprache und fehlende Übersetzungen in der CI finden.
---

# Testen

## Komponenten in einer bestimmten Locale

Importiere deinen Dialekt im Test so, wie es die Komponenten tun, und setze die Locale vor dem
Rendern. `reload: false` hält `setLocale` davon ab, unter [Routing](./routing.md) zu navigieren, und
`persist: false` davon, das Cookie zu schreiben, damit Tests einander keine Locale vererben:

```ts
// src/lib/Greeting.spec.ts
import { afterEach, expect, test } from 'vitest';
import { render } from 'svelte/server';
import { setLocale } from '#lib/i18n.ts';
import Greeting from './Greeting.svelte';

afterEach(() => setLocale('en', { reload: false, persist: false }));

test('greets in English by default', () => {
	expect(render(Greeting, { props: { name: 'Kat' } }).body).toContain('Hello, Kat!');
});

test('greets in German', () => {
	setLocale('de', { reload: false, persist: false });
	expect(render(Greeting, { props: { name: 'Kat' } }).body).toContain('Hallo, Kat!');
});
```

Der Test-Runner braucht das Svelte-Plugin, das auch `svelte-dialect` auflösbar macht (das Paket
liefert Svelte-Quellcode und wird über die Export-Bedingung `svelte` aufgelöst). Mit SvelteKit
liefert `sveltekit()` aus `@sveltejs/kit/vite` in der Vitest-Konfiguration das, `$app/*`
eingeschlossen:

```ts
// vitest.config.ts
import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	plugins: [sveltekit()],
	test: { include: ['src/**/*.spec.ts'] }
});
```

Dasselbe funktioniert in einem Browser-Test mit dem Browser-Modus von Vitest und
`vitest-browser-svelte`. Dort liest der Dialekt beim Start auch das Cookie und
`navigator.languages`, lege also die Browsersprache im Test-Setup fest oder setze die Locale wie oben
ausdrücklich.

## Ein eigener Dialekt

Um eine Komponente ohne deine echten Message-Dateien zu testen, erzeuge im Test einen kleinen
Dialekt. Schlüssel in `messages` müssen nur auf `<locale>/<namespace>.json` enden, und Werte dürfen
einfache Objekte sein:

```ts
import { createDialect } from 'svelte-dialect';

const { t, setLocale } = createDialect({
	messages: {
		'en/cart.json': {
			items: '.input {$count :number}\n.match $count\none {{1 item}}\n* {{{$count} items}}'
		},
		'de/cart.json': {
			items: '.input {$count :number}\n.match $count\none {{1 Artikel}}\n* {{{$count} Artikel}}'
		}
	},
	defaultLocale: 'en',
	strategy: ['default']
});

setLocale('de', { persist: false });
t('cart:items', { count: 3 }); // "3 Artikel"
```

`strategy: ['default']` macht die Start-Locale unabhängig von Cookies und Browser.

## Locale-Erkennung

`handle` nimmt ein einfaches Objekt mit den Teilen eines Request-Events, die es liest, seine
Entscheidungen lassen sich also ohne Server testen:

```ts
// src/hooks.spec.ts
import { expect, test } from 'vitest';
import { getLocale, handle } from '#lib/i18n.ts';

const eventFor = (path: string, headers: Record<string, string> = {}) => ({
	url: new URL(path, 'http://localhost'),
	request: new Request(new URL(path, 'http://localhost'), { headers }),
	cookies: { get: () => undefined, set: () => {} }
});

test('renders a request in the language Accept-Language asks for', async () => {
	let rendered = '';
	const response = await handle({
		event: eventFor('/', { 'accept-language': 'de-AT,de;q=0.9' }),
		resolve: (_event, options) => {
			rendered = getLocale();
			const html = '<html lang="%dialect.lang%" dir="%dialect.dir%">';
			return new Response(options?.transformPageChunk?.({ html, done: true }));
		}
	});

	expect(rendered).toBe('de');
	expect(await response.text()).toBe('<html lang="de" dir="ltr">');
	expect(response.headers.get('vary')).toContain('accept-language');
});

test('sends the default locale prefix to the bare address', async () => {
	const response = await handle({ event: eventFor('/en/setup'), resolve: () => new Response('') });
	expect(response.status).toBe(308);
	expect(response.headers.get('location')).toBe('/setup');
});
```

Innerhalb von `resolve` antworten `getLocale()` und `t()` in der Locale der Anfrage, wie in deinen
load-Funktionen.

## End-to-End-Tests

Die Browsersprache ist die letzte Quelle, die der Dialekt fragt, eine Test-Suite, die sie nicht
festlegt, besteht oder scheitert also je nach Rechner. Leg sie in der Playwright-Konfiguration fest
und nimm für einen Test über eine andere Sprache einen eigenen Kontext:

```ts
// playwright.config.ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
	use: { locale: 'en-US' }
});
```

```ts
import { expect, test } from '@playwright/test';

test('a German browser gets German', async ({ browser }) => {
	const context = await browser.newContext({ locale: 'de-DE' });
	const page = await context.newPage();
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('lang', 'de');
	await context.close();
});

test('the cookie remembers the choice', async ({ context, page, baseURL }) => {
	await context.addCookies([{ name: 'dialect', value: 'de', url: baseURL }]);
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('lang', 'de');
});
```

Um Elemente zu finden, nimm lieber Rollen mit Namen, die der Code festlegt, oder `data-testid` statt
sichtbarem Text: Text ändert sich mit der Sprache, und ein Test, der einen Button an seiner englischen
Beschriftung sucht, scheitert auf der deutschen Seite.

## Fehlende Übersetzungen in der CI

Zwei Befehle finden Übersetzungsfehler, bevor ein Test läuft:

```sh
# every t('…') key in the code exists in every locale; exits with 1 if not
npx svelte-dialect check --messages src/lib/messages --src src

# the committed key types match the message files
npx svelte-dialect typegen --messages src/lib/messages --out src/lib/i18n-keys.d.ts
git diff --exit-code src/lib/i18n-keys.d.ts
```

Mit [typisierten Schlüsseln](./typed-keys.md#strikte-parameter) scheitert `svelte-check` dann auch an
einem Aufruf, dem ein Parameter fehlt. Alle Flags stehen in der [CLI-Referenz](./cli.md).
