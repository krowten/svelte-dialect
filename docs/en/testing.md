---
title: Testing a translated Svelte app
sidebar: Testing
description: Unit tests for components that render translations, for the locale negotiation in handle, end-to-end tests in a fixed language, and catching missing translations in CI.
---

# Testing

## Components in a given locale

Import your dialect in the test the way components do, and set the locale before rendering.
`reload: false` keeps `setLocale` from navigating under [routing](./routing.md), and
`persist: false` from writing the cookie, so tests do not leak a locale into each other:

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

The test runner needs the Svelte plugin, which also makes `svelte-dialect` resolvable (it ships
Svelte source and resolves through the `svelte` export condition). With SvelteKit, `sveltekit()`
from `@sveltejs/kit/vite` in the Vitest config provides it, `$app/*` included:

```ts
// vitest.config.ts
import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	plugins: [sveltekit()],
	test: { include: ['src/**/*.spec.ts'] }
});
```

The same works in a browser test with Vitest browser mode and `vitest-browser-svelte`. There the
dialect also reads the cookie and `navigator.languages` at startup, so pin the browser language in
the test setup or set the locale explicitly as above.

## A dialect of its own

To test a component without your real message files, create a small dialect in the test. Keys of
`messages` only need to end in `<locale>/<namespace>.json`, and values can be plain objects:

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

`strategy: ['default']` keeps the starting locale independent of cookies and the browser.

## Locale negotiation

`handle` takes a plain object with the parts of a request event it reads, so its decisions can be
tested without a server:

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

Inside `resolve`, `getLocale()` and `t()` answer in the request's locale, as they do in your load
functions.

## End-to-end tests

The browser language is the last source the dialect asks, so a suite that does not fix it passes
or fails depending on the machine. Pin it in the Playwright config, and use a context of its own
for a test about another language:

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

To find elements, prefer roles with names fixed by the code, or `data-testid`, over visible text:
text changes with the language, and a test that finds a button by its English label fails on the
German page.

## Missing translations in CI

Two commands catch translation mistakes before a test runs:

```sh
# every t('…') key in the code exists in every locale; exits with 1 if not
npx svelte-dialect check --messages src/lib/messages --src src

# the committed key types match the message files
npx svelte-dialect typegen --messages src/lib/messages --out src/lib/i18n-keys.d.ts
git diff --exit-code src/lib/i18n-keys.d.ts
```

With [typed keys](./typed-keys.md#strict-parameters), `svelte-check` then also fails on a call
that misses a parameter. See the [CLI reference](./cli.md) for every flag.
