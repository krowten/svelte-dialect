---
title: i18n для Svelte в Tauri и десктоп-приложениях
sidebar: Десктоп-приложения
description: Локаль в настройках приложения вместо куки, язык системы через plugin-os, никакого мигания языком по умолчанию и уведомление нативного кода о смене языка в приложениях на Tauri и Electron.
---

# Десктоп-приложения и Tauri

В десктоп-приложении локаль — это настройка приложения, а не куки. Подключите эту настройку к
стратегии как собственный источник, прочитайте язык системы до первого рендера, а выбор пользователя
пусть сохраняет `setLocale`.

## Синхронное хранилище

Элементом стратегии может быть объект с `get` и `set`
([Собственный источник](./strategy.md#собственный-источник)). Синхронное хранилище вроде
`localStorage` или значение из preload-скрипта Electron подключается напрямую:

```ts
// src/lib/i18n.ts
import { createDialect } from 'svelte-dialect';

const saved = {
	get: () => localStorage.getItem('locale'),
	set: (locale: string) => localStorage.setItem('locale', locale)
};

export const { t, setLocale, getLocale, locales } = createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	strategy: [saved, 'navigator', 'default']
});
```

Переключателю языка остаётся вызвать `setLocale`: она обновит `<html lang>` и `dir`, перерисует все
`t()` и вызовет `set`. Без `'cookie'` в списке куки никто не трогает.

## Tauri

Фронтенд Tauri обычно — статическая сборка SvelteKit с `ssr = false`. В этом рецепте выбор хранится
в файле настроек через плагин store, так что Rust-сторона (меню, уведомления, диалоги) читает то же
значение через `StoreExt` плагина, а язык системы запрашивается у ОС плагином os:
`navigator.languages` — это то, что сообщает webview, а `plugin-os` читает настройку ОС.

<!-- steps -->

1. Добавьте оба плагина:

   ```sh
   npm run tauri add store
   npm run tauri add os
   ```

2. Разрешите их в capabilities приложения:

   ```json
   // src-tauri/capabilities/default.json
   {
   	"permissions": ["core:default", "store:default", "os:default"]
   }
   ```

3. Сделайте store методом `set` источника. Store отвечает асинхронно, поэтому стать `get` он не
   может: `createDialect` выполняется при импорте модуля.

   ```ts
   // src/lib/i18n.ts
   import { LazyStore } from '@tauri-apps/plugin-store';
   import { createDialect } from 'svelte-dialect/kit';

   export const settings = new LazyStore('settings.json');

   export const { t, setLocale, getLocale, locales, negotiate, onLocaleChange } = createDialect({
   	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
   	defaultLocale: 'en',
   	strategy: [{ set: (locale) => settings.set('locale', locale) }, 'default']
   });
   ```

4. Прочитайте сохранённую настройку и язык системы в `load` корневого layout. Она завершается до
   первого рендера, поэтому приложение не мигает языком по умолчанию:

   ```ts
   // src/routes/+layout.ts
   import type { LayoutLoad } from './$types';

   import { locale as systemLocale } from '@tauri-apps/plugin-os';
   import { negotiate, setLocale, settings } from '#lib/i18n.ts';

   export const ssr = false;

   export const load: LayoutLoad = async () => {
   	const saved = await settings.get<string>('locale');
   	const found = negotiate([saved, await systemLocale()].filter((tag) => tag != null));
   	// persist: false, or the system language would be stored as if the user had picked it
   	if (found) setLocale(found, { persist: false });
   };
   ```

5. Переключатель — обычный `setLocale`, сохранение — забота источника:

   ```svelte
   <!-- src/lib/LocaleSwitcher.svelte -->
   <script lang="ts">
   	import { getLocale, locales, setLocale } from '#lib/i18n.ts';
   </script>

   <select value={getLocale()} onchange={(event) => setLocale(event.currentTarget.value)}>
   	{#each locales as locale (locale)}
   		<option value={locale}>{locale}</option>
   	{/each}
   </select>
   ```

<!-- /steps -->

`negotiate` выбирает из предложенных локалей ту, что лучше всего подходит к тегу или списку, по тем
же правилам, что и встроенные источники, и возвращает `undefined`, если не подходит ничего. Сначала
по всему списку ищутся точные совпадения, поэтому локаль, сохранённая переключателем, побеждает, а
язык системы решает, только если ничего не сохранено.

`persist: false` применяет локаль, не вызывая `set` и не записывая куки. Без этого язык системы
сохранился бы как выбор пользователя, и смену языка ОС приложение потом бы не заметило. Store сам
сбрасывает значение на диск вскоре после изменения и ещё раз при штатном выходе.

## Уведомление нативного кода

Код вне Svelte, например модуль, который просит Rust-сторону перестроить меню, не может подписаться
на руну. `onLocaleChange` вызывает слушателя при каждой смене активной локали, что бы её ни вызвало:
`setLocale` с `persist` или без, навигация по URL, `configure`. Для локали, определённой при старте,
он не вызывается, поэтому прочитайте `getLocale()` в момент подписки. Возвращает функцию отписки.

```ts
// src/lib/native-locale.ts
import { invoke } from '@tauri-apps/api/core';
import { getLocale, onLocaleChange } from '#lib/i18n.ts';

// set_locale is a command of your own on the Rust side, e.g. one that rebuilds the menu
const tell = (locale: string) => invoke('set_locale', { locale }).catch(console.error);

void tell(getLocale());
onLocaleChange(tell);
```

Импортируйте модуль один раз, из корневого layout.

## Svelte без SvelteKit

У фронтенда на чистом Vite + Svelte нет функции `load`: прочитайте настройки в `main.ts`, потом
монтируйте приложение. `src/lib/i18n.ts` такой же, как в шаге 3, только импорт из `svelte-dialect`
вместо `svelte-dialect/kit`.

```ts
// src/main.ts
import { mount } from 'svelte';
import { locale as systemLocale } from '@tauri-apps/plugin-os';
import App from './App.svelte';
import { negotiate, setLocale, settings } from './lib/i18n.ts';

const start = async () => {
	const saved = await settings.get<string>('locale');
	const found = negotiate([saved, await systemLocale()].filter((tag) => tag != null));
	if (found) setLocale(found, { persist: false });
	mount(App, { target: document.body });
};

void start();
```

## Electron

Тот же подход работает, если `get` и `set` источника идут через preload-мост. Отдайте синхронный
геттер сохранённого значения (например, прочитанного один раз при загрузке preload) и асинхронный
сеттер через IPC и используйте их как источник:
`{ get: () => window.settings.locale, set: (locale) => window.settings.saveLocale(locale) }`.
