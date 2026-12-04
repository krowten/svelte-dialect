---
title: 'Локаль в URL в SvelteKit: /de/about через reroute'
sidebar: Локаль в URL
description: Локаль в URL без папки [locale] — reroute, localizeHref, переключение языка, базовый путь, редиректы и пререндеринг всех языков.
---

# Локаль в URL

Без роутинга адрес одинаков на всех языках, а локаль хранится в куки. С `routing: true` у каждой
локали, кроме локали по умолчанию, появляется префикс в пути: `/about` на языке по умолчанию,
`/de/about` по-немецки. Тогда у каждого языка есть свой адрес, которым можно поделиться, который
можно сохранить в закладки и который индексируют поисковики.

## Как включить

```ts
// src/lib/i18n.ts
export const { t, handle, reroute, localizeHref, setLocale } = createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	locales: ['en', 'de', 'fr'],
	routing: true
});
```

Затем экспортируйте `reroute` из `src/hooks.ts` и `handle` из `src/hooks.server.ts`, как на
странице [Установка](./setup.md#5-хук-reroute). `reroute` убирает префикс до того, как SvelteKit
подберёт маршрут, поэтому `/de/about` рендерит `src/routes/about/+page.svelte`: папки `[locale]`
нет, и маршруты остаются как есть.

Префикс пишется точно так же, как локаль. С `locales: ['en-US', 'de-DE']` адреса будут
`/de-DE/about`; чтобы получить `/de/about`, назовите локаль `de`. Отдельного соответствия, которое
надо держать в согласии, нет.

## Ссылки

Обычная `href="/about"` уводит с текущего языка: это адрес на языке по умолчанию. Стройте
внутренние ссылки через `localizeHref` — она добавляет префикс текущей локали или не добавляет
ничего для локали по умолчанию:

```svelte
<script lang="ts">
	import { localizeHref } from '#lib/i18n.ts';
</script>

<a href={localizeHref('/about')}>About</a>
<a href={localizeHref('/about', 'de')}>Über uns (Deutsch)</a>
```

`localizeHref(path, locale?)` сохраняет query-строку и хеш, убирает префикс, который в пути уже есть
(так `localizeHref(page.url.pathname, 'de')` переключает язык текущей страницы), и добавляет базовый
путь. Внешние URL, относительные пути, `mailto:` и ссылки `#hash` проходят без изменений. Такие
ссылки — обычная навигация SvelteKit без перезагрузки страницы, и локаль сама следует за URL.

### Правило линтера `svelte/no-navigation-without-resolve`

`eslint-plugin-svelte` требует пропускать каждую внутреннюю ссылку через `resolve()` из
`$app/paths`. `resolve()` ничего не знает о префиксах локали, поэтому, если обернуть в него
`localizeHref`, префикс потеряется или не сойдутся типы. Отключите правило для файлов, которые
строят ссылки через `localizeHref`:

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

## Переключение языка

`setLocale(locale)` при включённом роутинге переходит на ту же страницу под новым префиксом с полной
загрузкой страницы: сервер рендерит документ на новом языке, и URL, HTML и клиент совпадают. Выбор
она тоже сохраняет в куки. Переключатель языка — это `<select>`, который её вызывает, см.
[Установка](./setup.md#переключатель-языка).

Чтобы переходить самостоятельно, например через `goto` с состоянием, которое нужно сохранить,
передайте `reload: false`. Тогда локаль меняется на месте, а URL остаётся прежним, пока вы его не
смените:

```ts
import { goto } from '$app/navigation';
import { page } from '$app/state';

setLocale('de', { reload: false });
await goto(localizeHref(page.url.pathname, 'de'));
```

## Что означает URL

- **Префикс всегда побеждает.** `/de/about` — это немецкий, что бы ни говорили куки или браузер:
  адрес — это явный запрос конкретной версии страницы.
- **У локали по умолчанию один адрес.** Если по умолчанию `en`, `/en/about` отвечает редиректом 308
  на `/about`. Его делает `handle`, поэтому на статическом хостинге такого редиректа нет.
  Редиректятся только загрузки страниц; `fetch` из вашего кода к `/en/...` получает содержимое.
- **Адрес без префикса — не всегда локаль по умолчанию.** `/about` рендерится на языке, который
  называет куки, или `Accept-Language` на сервере, или язык браузера на статическом хостинге, и на
  языке по умолчанию — только если ни один источник не называет предложенную вами локаль. URL при
  этом в любом случае остаётся `/about`.

### Редирект с адресов без префикса

`detectOnBarePath: true` вместо этого отправляет посетителя на адрес его языка: загрузка страницы
`/about`, у которой куки или `Accept-Language` говорят «немецкий», отвечает 307 на `/de/about`.
Редирект временный, потому что предпочтение может измениться. Посещение адреса с префиксом затем
обновляет куки, так что следующий заход без префикса ведёт на последний увиденный язык. Нужен сервер
(`handle`); по умолчанию опция выключена, потому что меняет смысл адреса без префикса: без неё у
каждой страницы один стабильный адрес на каждый язык.

## Сопоставление маршрутов и проверки доступа

`reroute` решает только, какой маршрут рендерить; URL он не меняет. `event.url`, `url` в
load-функции и `page.url` показывают `/de/admin` — ровно то, что видно в браузере. Чтобы узнать, какой
маршрут рендерится, используйте `route.id` (`/admin`) — в нём префикса не бывает.

Это важно для проверок доступа в хуках: `/de/admin` рендерит тот же маршрут, что и `/admin`, поэтому
проверка `event.url.pathname.startsWith('/admin')` пропустит `/de/admin`. Проверяйте `event.route.id`:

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

## Приложение в подкаталоге

Задайте `paths.base` как обычно. `svelte-dialect/kit` читает его сам, поэтому префикс ищется после
базового пути: `/docs/de/about` при `base: '/docs'`. `localizeHref` и редиректы включают базовый путь.

```ts
// vite.config.ts
sveltekit({ paths: { base: '/docs' } });
```

Без SvelteKit передайте `base` в `createDialect` сами.

## Пререндеринг всех языков

Статическая сборка рендерит только страницы, до которых дошёл её краулер, а со страниц на языке по
умолчанию, с которых он начинает, на `/de/...` ничего не ссылается. Перечислите их через
`localizedEntries` из `svelte-dialect/entries`, которую можно импортировать в `vite.config.ts`:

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

`'*'` раскрывается во все маршруты без параметров плюс корень каждой локали, откуда краулер находит
остальное. Пути возвращаются без базового пути, потому что SvelteKit добавляет его к точкам входа
пререндеринга сам. `createDialect` возвращает свою `localizedEntries(paths)`, которая берёт локали
диалекта, — для кода, который может импортировать диалект.

На статическом хостинге нет сервера, который прочитал бы куки или `Accept-Language`: пререндеренный
`/about` всегда содержит локаль по умолчанию, а браузер переключает его на язык посетителя после
загрузки. Подробности — на странице [Деплой](./deploy.md).
