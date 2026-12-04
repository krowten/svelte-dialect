---
title: Svelte-i18n in Tauri- und Desktop-Apps
sidebar: Desktop-Apps
description: Die Locale in den Einstellungen der App statt in einem Cookie, die Systemsprache über plugin-os, kein Aufblitzen der Standardsprache und Benachrichtigung von nativem Code über einen Wechsel in Tauri- und Electron-Apps.
---

# Desktop-Apps und Tauri

In einer Desktop-App ist die Locale eine Einstellung der App, kein Cookie. Binde diese Einstellung als
eigene Quelle in die Strategie ein, lies die Systemsprache vor dem ersten Rendern und überlass das
Speichern der Nutzerwahl `setLocale`.

## Ein synchroner Speicher

Ein Eintrag der Strategie kann ein Objekt mit `get` und `set` sein
([Eigene Quelle](./strategy.md#eigene-quelle)). Ein synchroner Speicher wie `localStorage` oder ein
Wert aus einem Electron-Preload passt direkt hinein:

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

Ein Sprachumschalter ruft dann nur `setLocale` auf: Es aktualisiert `<html lang>` und `dir`, rendert
jedes `t()` neu und ruft `set` auf. Ohne `'cookie'` in der Liste fasst nichts Cookies an.

## Tauri

Ein Tauri-Frontend ist meist ein statischer SvelteKit-Build mit `ssr = false`. Dieses Rezept legt die
Wahl über das Store-Plugin in einer Einstellungsdatei ab, damit die Rust-Seite (Menüs,
Benachrichtigungen, Dialoge) denselben Wert über `StoreExt` liest, und fragt die Systemsprache mit
dem OS-Plugin beim Betriebssystem ab: `navigator.languages` ist das, was die Webview meldet,
`plugin-os` liest die Einstellung des Betriebssystems.

<!-- steps -->

1. Füge beide Plugins hinzu:

   ```sh
   npm run tauri add store
   npm run tauri add os
   ```

2. Erlaube sie in den Capabilities der App:

   ```json
   // src-tauri/capabilities/default.json
   {
   	"permissions": ["core:default", "store:default", "os:default"]
   }
   ```

3. Mach den Store zum `set` der Quelle. Der Store antwortet asynchron und kann daher kein `get` sein:
   `createDialect` läuft beim Import des Moduls.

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

4. Lies die gespeicherte Einstellung und die Systemsprache in der `load`-Funktion des Root-Layouts.
   Sie ist vor dem ersten Rendern fertig, sodass die App nie kurz in der Standardsprache erscheint:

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

5. Der Umschalter ist ein einfaches `setLocale`, das Speichern übernimmt die Quelle:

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

`negotiate` wählt die angebotene Locale, die am besten zu einem Tag oder einer Liste passt, nach
denselben Regeln wie die eingebauten Quellen, und gibt `undefined` zurück, wenn nichts passt. Exakte
Treffer werden zuerst in der ganzen Liste gesucht: Eine vom Umschalter gespeicherte Locale gewinnt,
und die Systemsprache entscheidet nur, wenn nichts gespeichert ist.

`persist: false` wendet die Locale an, ohne ein `set` aufzurufen oder das Cookie zu schreiben. Ohne
das würde die Systemsprache gespeichert, als hätte der Nutzer sie gewählt, und ein späterer Wechsel
der Systemsprache bliebe unbemerkt. Der Store schreibt den Wert kurz nach einer Änderung selbst auf
die Festplatte und noch einmal beim regulären Beenden.

## Nativen Code benachrichtigen

Code außerhalb von Svelte, etwa ein Modul, das die Rust-Seite ihre Menüs neu aufbauen lässt, kann
keine Rune abonnieren. `onLocaleChange` ruft einen Listener bei jedem Wechsel der aktiven Locale auf,
egal wodurch: `setLocale` mit oder ohne `persist`, eine Navigation über die URL, `configure`. Für die
beim Start bestimmte Locale wird er nicht aufgerufen, lies also beim Abonnieren `getLocale()`. Zurück
kommt eine Funktion zum Abbestellen.

```ts
// src/lib/native-locale.ts
import { invoke } from '@tauri-apps/api/core';
import { getLocale, onLocaleChange } from '#lib/i18n.ts';

// set_locale is a command of your own on the Rust side, e.g. one that rebuilds the menu
const tell = (locale: string) => invoke('set_locale', { locale }).catch(console.error);

void tell(getLocale());
onLocaleChange(tell);
```

Importiere das Modul einmal, aus dem Root-Layout.

## Svelte ohne SvelteKit

Ein reines Vite + Svelte-Frontend hat keine `load`-Funktion: Lies die Einstellungen in `main.ts` und
mounte danach. `src/lib/i18n.ts` ist dasselbe wie in Schritt 3, nur aus `svelte-dialect` statt
`svelte-dialect/kit` importiert.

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

Derselbe Ansatz funktioniert, wenn `get` und `set` der Quelle über eine Preload-Brücke gehen. Stelle
einen synchronen Getter für den gespeicherten Wert bereit (etwa einmal beim Laden des Preloads
gelesen) und einen asynchronen Setter über IPC, und nutze sie als Quelle:
`{ get: () => window.settings.locale, set: (locale) => window.settings.saveLocale(locale) }`.
