---
title: Ленивая загрузка переводов в SvelteKit
sidebar: Загрузка сообщений
description: Переводы в сборке, отдельные чанки по неймспейсам или загрузка из API и базы данных через remote-функции и fetch, с ожиданием в load-функции или в компоненте.
---

# Загрузка сообщений

Сообщения попадают в диалект тремя способами, которые свободно сочетаются: в сборке, отдельными
чанками при первом обращении или через ваш собственный загрузчик из API или базы данных.

## В сборке

```ts
createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en'
});
```

`import.meta.glob` с `eager: true` читает файлы при сборке и встраивает их. Во время работы — ни
одного запроса и нечего ждать: `t()` работает с первого рендера. Цена в том, что каждая страница
несёт все сообщения всех локалей. Для строк, нужных на каждой странице (навигация, кнопки, ошибки),
это нормально, для остальных — расточительно.

## Отдельными чанками

Уберите `eager: true`, и каждый файл станет отдельным чанком, который загружается, когда страница
впервые просит его неймспейс. Оба glob лежат рядом в `messages`:

```ts
createDialect({
	messages: {
		...import.meta.glob('./messages/**/*.json', { eager: true }),
		...import.meta.glob('./messages-lazy/**/*.json')
	},
	defaultLocale: 'en'
});
```

Посетитель тогда скачивает только неймспейсы своих страниц и только на своём языке. Пока неймспейс
не загружен, его ключи выводятся как есть, поэтому странице, которая его использует, нужно его
дождаться — одним из двух способов.

### Ждать в load-функции

`loadTranslations` загружает неймспейсы для текущей локали и возвращает `{ t }`. Universal
load-функция может возвращать функции, так что `t` приходит на страницу как данные. Это работает в
любом приложении на SvelteKit 3 без флагов компилятора:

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

Load-функция должна быть universal (`+page.ts`), а не серверной (`+page.server.ts`): результат
серверной load сериализуется, а функцию сериализовать нельзя. Чтобы вернуть и другие данные,
разверните результат: `return { ...(await loadTranslations('billing')), invoices }`.

### Ждать в компоненте

С `compilerOptions.experimental.async` (Svelte 5.36 или новее) дождитесь загрузки прямо в
компоненте:

```svelte
<!-- src/routes/dashboard/+page.svelte -->
<script lang="ts">
	import { loadTranslations } from '#lib/i18n.ts';

	const dashboard = await loadTranslations('dashboard');
</script>

<h1>{dashboard.t('dashboard:title')}</h1>
```

Серверный рендеринг тоже её дождётся, так что HTML приходит уже переведённым.

В обоих случаях работают и `loadTranslations('a')`, и `loadTranslations(['a', 'b'])`. Возвращаемая
`t` — та же функция, что экспортирует диалект, поэтому после загрузки неймспейса его ключи находит
любой `t()` в приложении.

## Из своего API

Если сообщения хранятся в базе данных или в сервисе переводов, передайте диалекту `loader`. Он
вызывается с локалью и неймспейсом и возвращает сообщения этого неймспейса, вложенные или плоские:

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

При серверном рендеринге нет страницы, относительно которой разрешить относительный URL, поэтому
`fetch` в загрузчике требует абсолютного адреса.

### Через remote-функцию

С remote-функциями SvelteKit загрузчик вызывает `query` как обычную функцию: не нужно писать
эндпоинт, а база данных остаётся на сервере. Для этого нужны `kit.experimental.remoteFunctions` и
`compilerOptions.experimental.async`:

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

Схема здесь обязательна: remote-функция — это публичный HTTP-эндпоинт, и аргументы приходят из
браузера.

### Что может вернуть загрузчик

Объект сообщений или модуль, у которого такой объект в экспорте `default`, так что
`() => import('./x.json')` работает как есть. Что-то другое, например `null` или массив, отклоняет
`loadTranslations` с [ошибкой](./errors.md#загрузка). Неймспейсы из сборки и ленивые записи glob
важнее загрузчика для файлов, которые они покрывают; загрузчику достаётся остальное.

## Кеширование и обновление

Неймспейс загружается один раз на локаль и хранится всё время жизни страницы в браузере и процесса
на сервере. Параллельные вызовы для одной локали и одного неймспейса делят один вызов загрузчика,
так что сто одновременных серверных рендеров дают один запрос, а не сто.

Чтобы подхватить изменённые сообщения, передайте `reload: true`. Неймспейс загрузится заново и
заменит старый, включая ключи, удалённые у источника:

```ts
await loadTranslations('dashboard', { reload: true });
```

Когда локаль меняется в браузере, все загруженные к этому моменту неймспейсы загружаются и для новой
локали, так что `t()` продолжает работать после переключения без повторной загрузки страницы.

## Запасные локали для ленивых неймспейсов

Ключ, которого нет в текущей локали, ищется в родственных локалях и затем в `defaultLocale`
([Запасные локали](./messages.md#запасные-локали)). Чтобы это работало, неймспейс запасной локали
тоже должен быть загружен. `loadTranslations` загружает его вместе с текущим, если он приходит из
ленивого glob; ваш `loader` для запасных локалей она не вызывает, чтобы не делать запросов, о
которых вы не просили. С загрузчиком возвращайте полные неймспейсы или подмешивайте локаль по
умолчанию в каждый ответ на своей стороне.

## Когда загрузка не удалась

- Если неймспейс текущей локали не загрузился, `loadTranslations` отклоняется с ошибкой, которую
  бросил загрузчик. В load-функции SvelteKit тогда рендерит страницу ошибки; чтобы вместо этого
  выводить ключи, перехватите ошибку внутри загрузчика.
- Неудача запасной локали или повторной загрузки после смены локали — только предупреждение:
  страница рендерится из того, что загрузилось.
- Неймспейс, у которого нет вообще никакого источника — ни в сборке, ни ленивой записи glob, ни
  загрузчика, — отклоняется с ошибкой «no loader configured».

Все сообщения перечислены на странице [Ошибки](./errors.md#загрузка).
