import type { PageServerLoad } from './$types.js';

import { highlight } from '../highlight.server.js';

const OWN = `// src/lib/i18n.ts
import { createDialect } from 'svelte-dialect';

const saved = {
	get: () => localStorage.getItem('locale'),
	set: (locale: string) => localStorage.setItem('locale', locale)
};

export const { t, setLocale, getLocale, locales } = createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	strategy: [saved, 'navigator', 'default']
});`;

const TAURI_INSTALL = `npm run tauri add store
npm run tauri add os`;

const TAURI_CAPABILITIES = `// src-tauri/capabilities/default.json
{
	"permissions": ["core:default", "store:default", "os:default"]
}`;

const TAURI_I18N = `// src/lib/i18n.ts
import { LazyStore } from '@tauri-apps/plugin-store';
import { createDialect } from 'svelte-dialect/kit';

export const settings = new LazyStore('settings.json');

export const { t, setLocale, getLocale, locales, negotiate, onLocaleChange } = createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	strategy: [{ set: (locale) => settings.set('locale', locale) }, 'default']
});`;

const TAURI_LAYOUT = `// src/routes/+layout.ts
import type { LayoutLoad } from './$types';

import { locale as systemLocale } from '@tauri-apps/plugin-os';
import { negotiate, setLocale, settings } from '#lib/i18n.ts';

export const ssr = false;

export const load: LayoutLoad = async () => {
	const saved = await settings.get<string>('locale');
	const found = negotiate([saved, await systemLocale()].filter((tag) => tag != null));
	// persist: false, or the system language would be stored as if the user had picked it
	if (found) setLocale(found, { persist: false });
};`;

const TAURI_SWITCH = `<!-- src/lib/LocaleSwitcher.svelte -->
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
</label>`;

const TAURI_NATIVE = `// src/lib/native-locale.ts
import { invoke } from '@tauri-apps/api/core';
import { getLocale, onLocaleChange } from '#lib/i18n.ts';

// set_locale is a command of your own on the Rust side, e.g. one that rebuilds the menu
const tell = (locale: string) => invoke('set_locale', { locale }).catch(console.error);

void tell(getLocale());
onLocaleChange(tell);`;

const VITE_MAIN = `// src/main.ts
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

void start();`;

export const load: PageServerLoad = async () => ({
	ownCode: await highlight(OWN, 'ts'),
	tauriInstallCode: await highlight(TAURI_INSTALL, 'sh'),
	tauriCapabilitiesCode: await highlight(TAURI_CAPABILITIES, 'jsonc'),
	tauriI18nCode: await highlight(TAURI_I18N, 'ts'),
	tauriLayoutCode: await highlight(TAURI_LAYOUT, 'ts'),
	tauriSwitchCode: await highlight(TAURI_SWITCH, 'svelte'),
	tauriNativeCode: await highlight(TAURI_NATIVE, 'ts'),
	viteMainCode: await highlight(VITE_MAIN, 'ts')
});
