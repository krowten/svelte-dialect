---
layout: landing
title: 'svelte-dialect: i18n для Svelte 5 на MessageFormat 2'
description: Небольшая i18n-библиотека для Svelte 5 и SvelteKit на рунах и MessageFormat 2, с типизированными ключами, локалью в URL и переводами, загружаемыми по требованию.
---

<!-- hero -->

# svelte-dialect

i18n для Svelte 5 и SvelteKit на MessageFormat 2. Локаль — это руна, сервер выбирает её для
каждого запроса, и она может жить в URL без папки `[locale]`.

[Начать](./setup.md) [Справочник API](./api.md) [GitHub](https://github.com/krowten/svelte-dialect)

```svelte
<script lang="ts">
	import { localizeHref, t } from '#lib/i18n.ts';

	let count = $state(3);
</script>

<a href={localizeHref('/cart')}>
	{t('cart:items', { count })}
</a>
```

<!-- /hero -->

<!-- cards -->

**[Установка одной командой](./setup.md)**

`npx sv add svelte-dialect` создаёт диалект, файлы сообщений и оба хука в готовом проекте на
SvelteKit 3.

**[MessageFormat 2](./messages.md)**

Множественное число по правилам самой локали, выбор вариантов, числа, деньги и даты, свои функции —
в стандартном синтаксисе сообщений Unicode.

**[Локаль в URL](./routing.md)**

`/about` для локали по умолчанию, `/de/about` для остальных, через `reroute`. Дублировать папки
маршрутов не нужно.

**[Выбор для каждого запроса](./strategy.md)**

Префикс в URL, куки, `Accept-Language` или собственный источник, в порядке, который вы задаёте.
Параллельные запросы никогда не делят одну локаль.

**[Типизированные ключи](./typed-keys.md)**

CLI генерирует объединение ключей и параметры каждого сообщения; `check` роняет CI на
отсутствующем переводе.

**[Загрузка по требованию](./sources.md)**

В сборку — то, что нужно каждой странице, остальное — по неймспейсам из чанков, API или базы
данных.

**[Разметка в переводах](./rich-text.md)**

Ссылки и выделение внутри перевода рендерятся через сниппеты Svelte, а не HTML-строки.

**[Десктоп-приложения](./desktop.md)**

Tauri и Electron: локаль в настройках приложения, язык системы, без куки.

<!-- /cards -->
