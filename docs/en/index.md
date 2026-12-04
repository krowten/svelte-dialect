---
layout: landing
title: 'svelte-dialect: Svelte 5 i18n with MessageFormat 2'
description: Small i18n library for Svelte 5 and SvelteKit with runes, MessageFormat 2, typed message keys, locale routing and translations loaded on demand.
---

<!-- hero -->

# svelte-dialect

i18n for Svelte 5 and SvelteKit on MessageFormat 2. The locale is a rune, the server picks it per
request, and it can live in the URL without a `[locale]` folder.

[Get started](./setup.md) [API reference](./api.md) [GitHub](https://github.com/krowten/svelte-dialect)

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

**[Set up in one command](./setup.md)**

`npx sv add svelte-dialect` writes the dialect, the message files and both hooks in an existing
SvelteKit 3 project.

**[MessageFormat 2](./messages.md)**

Plurals by the locale's own rules, selectors, numbers, money and dates, and custom functions, in
the Unicode standard message syntax.

**[Locale in the URL](./routing.md)**

`/about` for the default locale, `/de/about` for the rest, through `reroute`. No route folders to
duplicate.

**[Picked per request](./strategy.md)**

URL prefix, cookie, `Accept-Language` or a source of your own, in an order you choose. Concurrent
requests never share a locale.

**[Typed keys](./typed-keys.md)**

A CLI generates the key union and each message's parameters; `check` fails CI on a missing
translation.

**[Loaded on demand](./sources.md)**

Bundle what every page needs, load the rest per namespace from chunks, an API or a database.

**[Rich text](./rich-text.md)**

Links and emphasis inside a translation render through Svelte snippets, not HTML strings.

**[Desktop apps](./desktop.md)**

Tauri and Electron: the locale in the app's settings, the system language, no cookie.

<!-- /cards -->
