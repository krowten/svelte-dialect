<!-- Generated from the docs site by scripts/markdown.ts (bun run build:docs). Edit the page in src/routes and its messages instead. -->

# Desktop apps and Tauri

In a desktop app the locale is a setting the app owns, not a cookie. Plug that setting into the strategy as a source of your own, read the system language before the first render, and let setLocale save the user's choice.

## A locale source of your own

Besides the built-in names, a strategy entry can be an object with get, set or both. get is read while the locale is resolved, at startup and after a URL-driven navigation, and the first source that names an offered locale wins; its value is matched like a language list, so de-AT finds de. set is called by every setLocale, whatever the source's position in the list. Custom sources run in the browser only. A synchronous store such as localStorage, or a value an Electron preload exposes, fits in directly:

src/lib/i18n.ts 

```ts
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

A language switcher then only calls setLocale: it updates <html lang> and dir, re-renders every t() and calls set on every source that has one. A set that throws or rejects is logged and doesn't stop the switch.

The cookie is a source like the others: it is read and written only while the strategy includes cookie. Leave it out, as above, and nothing touches cookies at all.

## Tauri recipe

A Tauri frontend is usually a SvelteKit static build with ssr = false. Keep the choice in a settings file through the store plugin, so the Rust side (menus, notifications, dialogs) reads the same value through the plugin's StoreExt. Ask the operating system for its language with the os plugin: navigator.languages is whatever the webview reports, while plugin-os reads the OS setting.

Add both plugins and allow them in the app's capabilities:

```sh
npm run tauri add store
npm run tauri add os
```

src-tauri/capabilities/default.json 

```jsonc
{
	"permissions": ["core:default", "store:default", "os:default"]
}
```

The store answers asynchronously, so it can't be a get: createDialect runs when the module is imported. Make it the source's set, and read it in the root layout's load instead, which finishes before the first render, so the app never flashes in the default language.

src/lib/i18n.ts 

```ts
import { LazyStore } from '@tauri-apps/plugin-store';
import { createDialect } from 'svelte-dialect/kit';

export const settings = new LazyStore('settings.json');

export const { t, setLocale, getLocale, locales, negotiate, onLocaleChange } = createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	strategy: [{ set: (locale) => settings.set('locale', locale) }, 'default']
});
```

src/routes/+layout.ts 

```ts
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

negotiate picks the offered locale that best matches a tag or a list, with the same matching the built-in sources use, and returns undefined when nothing fits. Exact matches are tried across the whole list first, so a locale saved by the switcher wins, and the system language decides only when nothing is saved. persist: false applies the locale without calling any set or writing the cookie; without it, the system language would be stored as if the user had picked it, and a later change of the OS language would no longer be followed.

The switcher is plain setLocale; saving is the source's job. The store writes to disk on its own shortly after a change, and again on a clean exit.

src/lib/LocaleSwitcher.svelte 

```svelte
<script lang="ts">
	import { getLocale, locales, setLocale, t } from '#lib/i18n.ts';
</script>

<label>
	{t('common:language')}
	<select value={getLocale()} onchange={(event) => setLocale(event.currentTarget.value)}>
		{#each locales as locale (locale)}
			<option value={locale}>{locale}</option>
		{/each}
	</select>
</label>
```

Code outside Svelte, such as a module that tells the Rust side to rebuild its menus, can't subscribe to a rune. onLocaleChange calls a listener whenever the active locale changes, whatever changed it: setLocale with or without persist, a URL-driven navigation, configure. It isn't called for the locale resolved at startup, so read getLocale() when you subscribe, and it returns a function that unsubscribes. Import the module once, from the root layout:

src/lib/native-locale.ts 

```ts
import { invoke } from '@tauri-apps/api/core';
import { getLocale, onLocaleChange } from '#lib/i18n.ts';

// set_locale is a command of your own on the Rust side, e.g. one that rebuilds the menu
const tell = (locale: string) => invoke('set_locale', { locale }).catch(console.error);

void tell(getLocale());
onLocaleChange(tell);
```

## Svelte without SvelteKit

A plain Vite + Svelte frontend has no load function: read the settings in main.ts, then mount. src/lib/i18n.ts is the same as above, imported from svelte-dialect instead of svelte-dialect/kit.

src/main.ts 

```ts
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
