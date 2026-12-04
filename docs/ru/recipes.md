---
title: Рецепты i18n для Svelte — SEO, hreflang, язык пользователя, серверный код
sidebar: Рецепты
description: Переведённые заголовки и описания, ссылки canonical и hreflang, многоязычная карта сайта, сохранение языка вошедшего пользователя и локаль в серверном коде.
---

# Рецепты

## Заголовки, описания и hreflang

Держите заголовок и описание каждой страницы в сообщениях и сообщайте поисковикам о других языковых
версиях страницы ссылками `hreflang`. С [роутингом](./routing.md) у каждого языка свой адрес:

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

`x-default` указывает страницу для посетителей, чей язык вы не предлагаете; используйте локаль по
умолчанию. В пререндеренной сборке `page.url.origin` — это origin, с которым SvelteKit пререндерит:
задайте свой публичный через `paths: { origin: 'https://example.com' }` в опциях `sveltekit()`.

## Карта сайта со всеми языками

Пререндеренный эндпоинт перечисляет каждую страницу на каждом языке:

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

На `/sitemap.xml` никто не ссылается, поэтому добавьте его в `prerender.entries` рядом с
[локализованными точками входа](./routing.md#пререндеринг-всех-языков).

## Сохранение языка вошедшего пользователя

Храните язык в учётной записи и кладите его в куки локали с сервера — при входе и при смене языка.
`handle` следующего запроса прочитает куки как обычно:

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

Форма работает без JavaScript, а редирект приводит на страницу настроек уже на новом языке.
Используйте имя куки, которое вы настроили, если это не `dialect` по умолчанию. Куки должны быть в
[стратегии](./strategy.md#порядок-поиска), где они и стоят по умолчанию.

## Локаль в серверном коде

Внутри запроса, прошедшего через `handle`, серверный код видит локаль этого запроса: `t()`,
`getLocale()`, `formatNumber()` и `formatDate()` в серверной load-функции, form action, эндпоинте
или следующем хуке отвечают на языке посетителя.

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

Вне запроса посетителя нет: в фоновой задаче или на уровне модуля диалект отвечает на
`defaultLocale`. Способа отформатировать сообщение в локали, отличной от текущей, пока нет —
например, письмо пользователю на его сохранённом языке из воркера очереди. Делайте это внутри
запроса в локали этого пользователя или держите такие шаблоны вне диалекта.

## Передача локали в ваш API

Читайте её в момент вызова — подписываться не на что:

```ts
import { getLocale } from '#lib/i18n.ts';

export const api = (path: string, init: RequestInit = {}) =>
	fetch(`https://api.example.com${path}`, {
		...init,
		headers: { ...init.headers, 'accept-language': getLocale() }
	});
```

Для кода, который должен действовать при смене, а не читать значение, — например, держать другие
окна в согласии, — используйте `onLocaleChange`:

```ts
import { onLocaleChange, setLocale } from '#lib/i18n.ts';

const channel = new BroadcastChannel('locale');
onLocaleChange((locale) => channel.postMessage(locale));
channel.onmessage = (event) => setLocale(event.data, { persist: false });
```

## Название языка на нём самом

`Intl.DisplayNames` называет язык на этом же языке, так что каждый посетитель найдёт свой в меню:

```ts
const nameOf = (locale: string) =>
	new Intl.DisplayNames([locale], { type: 'language' }).of(locale) ?? locale;

nameOf('de'); // "Deutsch"
nameOf('ru'); // "русский"
```
