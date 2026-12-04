---
title: Установка i18n в SvelteKit и Svelte 5
sidebar: Установка
description: Установите svelte-dialect, подключите handle и reroute, выведите первую переведённую строку и переключатель языка — в SvelteKit или в приложении на чистом Vite + Svelte.
---

# Установка

На этой странице приложение на SvelteKit 3 проходит путь от пустой папки до двух языков, с локалью
в URL и переключателем языка. Приложения на чистом Vite + Svelte описаны в разделе
[Без SvelteKit](#без-sveltekit).

Требования: Svelte 5, Node.js 22.17 или новее (или Bun) и SvelteKit 3 для всего, что работает на
сервере: локали в URL, `handle` и серверного рендеринга на языке посетителя.

## Установка через Svelte CLI

<!-- steps -->

1. Создайте приложение или пропустите этот шаг в готовом проекте на SvelteKit 3:

   ```sh
   npx sv create my-app --template minimal --types ts
   cd my-app
   ```

2. Добавьте svelte-dialect:

   ```sh
   npx sv add svelte-dialect
   ```

   Команда спросит локали (первая станет локалью по умолчанию) и нужна ли локаль в URL. Чтобы
   обойтись без вопросов, передайте ответы прямо в команде:
   `npx sv add svelte-dialect=locales:en,de+routing:yes`.

3. Выведите сообщение и запустите dev-сервер командой `npm run dev`:

   ```svelte
   <!-- src/routes/+page.svelte -->
   <script lang="ts">
   	import { t } from '#lib/i18n.ts';
   </script>

   <p>{t('common:greeting', { name: 'world' })}</p>
   ```

   На `/` будет «Hello, world!». Переведите `src/lib/messages/de/common.json`, и на `/de` появится
   немецкая строка.

<!-- /steps -->

Что сделала команда:

- добавила `svelte-dialect` в `dependencies`;
- создала `src/lib/i18n.ts`, где создаётся диалект (шаг 3 ручной установки ниже);
- создала `src/lib/messages/<locale>/common.json` для каждой локали с одним приветствием для
  перевода;
- экспортировала `handle` из `src/hooks.server.ts`, обернув уже существующий `handle` в
  `sequence()`, а при локали в URL — ещё и `reroute` из `src/hooks.ts`;
- добавила `lang="%dialect.lang%"` и `dir="%dialect.dir%"` в тег `<html>` в `src/app.html`.

Существующие `src/lib/i18n.ts` и файлы сообщений она не трогает, а существующие хуки и `app.html`
правит на месте. Повторный запуск ничего не меняет. Команда работает и в проекте на Svelte без
SvelteKit: тогда она создаёт только `src/lib/i18n.ts` и файлы сообщений.

## Установка вручную

Тот же результат, по одному файлу.

### 1. Установите пакет

```sh
npm install svelte-dialect
```

### 2. Напишите сообщение

Один JSON-файл на локаль и неймспейс: `src/lib/messages/<locale>/<namespace>.json`. Значения —
[MessageFormat 2](./messages.md).

```json
// src/lib/messages/en/common.json
{ "greeting": "Hello, {$name}!" }
```

```json
// src/lib/messages/de/common.json
{ "greeting": "Hallo, {$name}!" }
```

### 3. Создайте диалект

Один раз, в `src/lib/i18n.ts`. `routing: true` помещает каждую локаль, кроме локали по умолчанию,
под префикс в URL; без этой опции адреса остаются прежними, а локаль запоминается только в куки.

```ts
// src/lib/i18n.ts
import { createDialect } from 'svelte-dialect/kit';

export const { t, setLocale, getLocale, locales, localizeHref, handle, reroute } = createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	routing: true
});
```

Список локалей берётся из имён папок в `messages/`; чтобы задать его явно, передайте
`locales: ['en', 'de']`. Все опции собраны в [справочнике API](./api.md#опции).

### 4. Хук `handle`

SvelteKit вызывает `handle` на каждый запрос. Он выбирает локаль (префикс в URL, затем куки, затем
`Accept-Language`, см. [Выбор локали](./strategy.md)), рендерит в ней страницу и заполняет
плейсхолдеры в `<html>` из шага 6.

```ts
// src/hooks.server.ts
import type { Handle } from '@sveltejs/kit/hooks';

import { handle as dialect } from '#lib/i18n.ts';

export const handle: Handle = dialect;
```

Если есть другие хуки, соедините их через `sequence` из `@sveltejs/kit/hooks`:
`export const handle = sequence(dialect, auth)`.

### 5. Хук `reroute`

Нужен только при `routing: true`. Он живёт в `src/hooks.ts`, который работает и на сервере, и на
клиенте, а не в `hooks.server.ts`. Он убирает префикс до того, как SvelteKit подберёт маршрут,
поэтому `/de/about` рендерит `src/routes/about/+page.svelte` без папки `[locale]`.

```ts
// src/hooks.ts
import type { Reroute } from '@sveltejs/kit/hooks';

import { reroute as dialect } from '#lib/i18n.ts';

export const reroute: Reroute = dialect;
```

### 6. Документ

`handle` подставляет вместо обоих плейсхолдеров локаль и направление письма.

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

Новые здесь только два атрибута `<html>`; остальное в вашем `app.html` оставьте как есть.

### 7. Выведите сообщение

```svelte
<!-- src/routes/+page.svelte -->
<script lang="ts">
	import { t } from '#lib/i18n.ts';
</script>

<p>{t('common:greeting', { name: 'world' })}</p>
```

Ключ — это `namespace:path`: имя файла, двоеточие, затем ключ внутри файла. `t()` реактивна: всё,
что её выводит, перерисовывается при смене локали.

## Переключатель языка

`setLocale` переключает локаль и запоминает её в куки. При `routing: true` она ещё и переходит на
ту же страницу под новым префиксом с полной загрузкой страницы: сервер рендерит новый язык, и URL,
документ и клиент совпадают.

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

Выведите его в `src/routes/+layout.svelte`. Ссылки между страницами стройте через `localizeHref`,
чтобы они сохраняли префикс: `<a href={localizeHref('/about')}>`. См. [Ссылки](./routing.md#ссылки).

## Без SvelteKit

В приложении на чистом Vite + Svelte импортируйте из корневого входа. Хуков и плейсхолдеров в
`app.html` нет; `<html lang>` и `dir` диалект в браузере выставляет сам.

```ts
// src/lib/i18n.ts
import { createDialect } from 'svelte-dialect';

export const { t, setLocale, getLocale, locales } = createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en'
});
```

Локаль берётся из куки, которую пишет `setLocale`, затем из языка браузера. Сообщения, `t()`,
[`Rich`](./rich-text.md), [ленивые неймспейсы](./sources.md) и
[типизированные ключи](./typed-keys.md) работают так же, как в приложении на Kit. Того, что требует
сервера или роутера Kit, здесь нет: `handle`, `reroute`, локали в URL и префиксов в `localizeHref`.

Пакет поставляется исходниками Svelte с рунами, поэтому он находится только через условие экспорта
`svelte`, которое выставляет `@sveltejs/vite-plugin-svelte`. Инструменты, загружающие его без
плагина Svelte, например проект Vitest с окружением `node`, сообщат, что пакет не найден: добавьте
туда плагин или `resolve: { conditions: ['svelte'] }`. Импортам только типов ничего не нужно.

## Дальше

- [Файлы сообщений](./messages.md): множественное число, числа, даты и что делает сломанное
  сообщение.
- [Локаль в URL](./routing.md): префиксы, ссылки и пререндеринг.
- [Типизированные ключи](./typed-keys.md): автодополнение и ошибки типов для ключей и параметров.
