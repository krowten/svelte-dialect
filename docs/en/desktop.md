---
title: Svelte i18n in Tauri and desktop apps
sidebar: Desktop apps
description: Keep the locale in the app's own settings instead of a cookie, follow the system language through plugin-os, avoid a flash of the default language, and tell native code about a switch in Tauri and Electron apps.
---

# Desktop apps and Tauri

In a desktop app the locale is a setting the app owns, not a cookie. Plug that setting into the
strategy as a source of your own, read the system language before the first render, and let
`setLocale` save the user's choice.

## A synchronous store

A strategy entry can be an object with `get` and `set`
([A source of your own](./strategy.md#a-source-of-your-own)). A synchronous store, such as
`localStorage` or a value an Electron preload exposes, fits in directly:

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

A language switcher then only calls `setLocale`: it updates `<html lang>` and `dir`, re-renders
every `t()` and calls `set`. Without `'cookie'` in the list, nothing touches cookies.

## Tauri

A Tauri frontend is usually a SvelteKit static build with `ssr = false`. This recipe keeps the
choice in a settings file through the store plugin, so the Rust side (menus, notifications,
dialogs) reads the same value through the plugin's `StoreExt`, and asks the operating system for
its language with the os plugin: `navigator.languages` is whatever the webview reports, while
`plugin-os` reads the OS setting.

<!-- steps -->

1. Add both plugins:

   ```sh
   npm run tauri add store
   npm run tauri add os
   ```

2. Allow them in the app's capabilities:

   ```json
   // src-tauri/capabilities/default.json
   {
   	"permissions": ["core:default", "store:default", "os:default"]
   }
   ```

3. Make the store the source's `set`. The store answers asynchronously, so it cannot be a `get`:
   `createDialect` runs when the module is imported.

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

4. Read the saved setting and the system language in the root layout's `load`. It finishes before
   the first render, so the app never flashes in the default language:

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

5. The switcher is plain `setLocale`; saving is the source's job:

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

`negotiate` picks the offered locale that best matches a tag or a list, with the matching the
built-in sources use, and returns `undefined` when nothing fits. Exact matches are tried across the
whole list first, so a locale saved by the switcher wins, and the system language decides only
when nothing is saved.

`persist: false` applies the locale without calling any `set` or writing the cookie. Without it,
the system language would be stored as if the user had picked it, and a later change of the OS
language would no longer be followed. The store writes to disk on its own shortly after a change,
and again on a clean exit.

## Telling native code

Code outside Svelte, such as a module that asks the Rust side to rebuild its menus, cannot
subscribe to a rune. `onLocaleChange` calls a listener whenever the active locale changes, whatever
changed it: `setLocale` with or without `persist`, a URL-driven navigation, `configure`. It is not
called for the locale resolved at startup, so read `getLocale()` when you subscribe. It returns a
function that unsubscribes.

```ts
// src/lib/native-locale.ts
import { invoke } from '@tauri-apps/api/core';
import { getLocale, onLocaleChange } from '#lib/i18n.ts';

// set_locale is a command of your own on the Rust side, e.g. one that rebuilds the menu
const tell = (locale: string) => invoke('set_locale', { locale }).catch(console.error);

void tell(getLocale());
onLocaleChange(tell);
```

Import the module once, from the root layout.

## Svelte without SvelteKit

A plain Vite + Svelte frontend has no `load` function: read the settings in `main.ts`, then mount.
`src/lib/i18n.ts` is the same as in step 3, imported from `svelte-dialect` instead of
`svelte-dialect/kit`.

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

The same approach works with the source's `get` and `set` going through a preload bridge. Expose
a synchronous getter for the saved value (for example read once at preload time) and an
asynchronous setter over IPC, then use them as the source:
`{ get: () => window.settings.locale, set: (locale) => window.settings.saveLocale(locale) }`.
