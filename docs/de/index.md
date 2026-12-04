---
layout: landing
title: 'svelte-dialect: i18n für Svelte 5 mit MessageFormat 2'
description: Kleine i18n-Bibliothek für Svelte 5 und SvelteKit mit Runes, MessageFormat 2, typisierten Schlüsseln, Locale-Routing und Übersetzungen, die bei Bedarf geladen werden.
---

<!-- hero -->

# svelte-dialect

i18n für Svelte 5 und SvelteKit auf MessageFormat 2. Die Locale ist eine Rune, der Server wählt sie
pro Anfrage, und sie kann ohne `[locale]`-Ordner in der URL stehen.

[Loslegen](./setup.md) [API-Referenz](./api.md) [GitHub](https://github.com/krowten/svelte-dialect)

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

**[Einrichtung mit einem Befehl](./setup.md)**

`npx sv add svelte-dialect` legt in einem bestehenden SvelteKit-3-Projekt den Dialekt, die
Message-Dateien und beide Hooks an.

**[MessageFormat 2](./messages.md)**

Plural nach den Regeln der Locale selbst, Auswahl, Zahlen, Geld und Datumsangaben sowie eigene
Funktionen, in der standardisierten Message-Syntax von Unicode.

**[Locale in der URL](./routing.md)**

`/about` für die Standard-Locale, `/de/about` für die übrigen, über `reroute`. Keine Routen-Ordner,
die du doppelt pflegen musst.

**[Pro Anfrage gewählt](./strategy.md)**

URL-Präfix, Cookie, `Accept-Language` oder eine eigene Quelle, in der Reihenfolge, die du festlegst.
Parallele Anfragen teilen sich nie eine Locale.

**[Typisierte Schlüssel](./typed-keys.md)**

Eine CLI erzeugt die Schlüssel-Union und die Parameter jeder Message; `check` lässt die CI bei einer
fehlenden Übersetzung scheitern.

**[Bei Bedarf geladen](./sources.md)**

Bündle, was jede Seite braucht, und lade den Rest pro Namespace aus Chunks, einer API oder einer
Datenbank.

**[Rich Text](./rich-text.md)**

Links und Hervorhebungen in einer Übersetzung werden über Svelte-Snippets gerendert, nicht als
HTML-Strings.

**[Desktop-Apps](./desktop.md)**

Tauri und Electron: die Locale in den Einstellungen der App, die Systemsprache, kein Cookie.

<!-- /cards -->
