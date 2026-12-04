---
title: Тестирование переведённого приложения на Svelte
sidebar: Тестирование
description: Юнит-тесты компонентов с переводами и выбора локали в handle, end-to-end тесты на фиксированном языке и поиск отсутствующих переводов в CI.
---

# Тестирование

## Компоненты в заданной локали

Импортируйте в тесте свой диалект так же, как это делают компоненты, и задайте локаль перед
рендером. `reload: false` не даёт `setLocale` переходить на другой адрес при
[роутинге](./routing.md), а `persist: false` — писать куки, так что тесты не протекают локалью друг в
друга:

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

Тест-раннеру нужен плагин Svelte — он же делает `svelte-dialect` находимым (пакет поставляется
исходниками Svelte и разрешается через условие экспорта `svelte`). В SvelteKit это даёт `sveltekit()`
из `@sveltejs/kit/vite` в конфиге Vitest, вместе с `$app/*`:

```ts
// vitest.config.ts
import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	plugins: [sveltekit()],
	test: { include: ['src/**/*.spec.ts'] }
});
```

То же самое работает в браузерном тесте с browser mode Vitest и `vitest-browser-svelte`. Там диалект
при старте ещё и читает куки и `navigator.languages`, поэтому зафиксируйте язык браузера в настройке
тестов или задайте локаль явно, как выше.

## Отдельный диалект

Чтобы проверить компонент без настоящих файлов сообщений, создайте в тесте маленький диалект. Ключам
`messages` достаточно оканчиваться на `<locale>/<namespace>.json`, а значениями могут быть обычные
объекты:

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

`strategy: ['default']` делает начальную локаль независимой от куки и браузера.

## Выбор локали

`handle` принимает обычный объект с теми частями события запроса, которые он читает, поэтому его
решения можно проверить без сервера:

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

Внутри `resolve` функции `getLocale()` и `t()` отвечают в локали запроса — так же, как в ваших
load-функциях.

## End-to-end тесты

Язык браузера — последний источник, который спрашивает диалект, поэтому набор тестов без
фиксированного языка проходит или падает в зависимости от машины. Зафиксируйте язык в конфиге
Playwright, а для теста про другой язык заведите отдельный контекст:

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

Элементы лучше искать по ролям с именами, которые задаёт код, или по `data-testid`, а не по видимому
тексту: текст меняется вместе с языком, и тест, который ищет кнопку по английской подписи, упадёт на
немецкой странице.

## Отсутствующие переводы в CI

Две команды ловят ошибки в переводах ещё до запуска тестов:

```sh
# every t('…') key in the code exists in every locale; exits with 1 if not
npx svelte-dialect check --messages src/lib/messages --src src

# the committed key types match the message files
npx svelte-dialect typegen --messages src/lib/messages --out src/lib/i18n-keys.d.ts
git diff --exit-code src/lib/i18n-keys.d.ts
```

С [типизированными ключами](./typed-keys.md#строгие-параметры) `svelte-check` после этого падает и
на вызове, в котором не хватает параметра. Все флаги — в [справочнике CLI](./cli.md).
