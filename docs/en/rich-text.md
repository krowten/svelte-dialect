---
title: Rich text translations in Svelte with snippets
sidebar: Rich text
description: Links, bold text and components inside translated messages, rendered through Svelte snippets instead of raw HTML, with options, nesting and safe handling of missing markup.
---

# Rich text

A link inside a translated sentence is the classic i18n problem: split the sentence into three keys
and the translator loses the word order; put HTML in the translation and you render strings with
`{@html}`. MessageFormat 2 has markup for exactly this, and the `Rich` component renders it through
Svelte snippets.

## Markup in a message

```json
// src/lib/messages/en/home.json
{ "cta": "Read {#link}the docs{/link} before you ship" }
```

```json
// src/lib/messages/de/home.json
{ "cta": "Lies {#link}die Doku{/link}, bevor du live gehst" }
```

`{#link}` opens markup named `link`, `{/link}` closes it, `{#br/}` stands alone. The names are
yours; the translation decides where the markup goes.

## Rendering it

`formatParts` formats the message into parts, and `Rich` renders them, handing each piece of markup
to the snippet with the same name:

```svelte
<script lang="ts">
	import { Rich } from 'svelte-dialect';
	import { formatParts, localizeHref } from '#lib/i18n.ts';
</script>

<p>
	<Rich parts={formatParts('home:cta')}>
		{#snippet link(children)}<a href={localizeHref('/docs')}>{@render children()}</a>{/snippet}
	</Rich>
</p>
```

A snippet receives two arguments: a snippet that renders the markup's contents, and the markup's
options. Text and interpolated values are escaped like any Svelte text, so a translation cannot
inject HTML.

`formatParts` takes the same arguments as `t()`, parameters included:
`formatParts('home:welcome', { name })`.

## Options

Markup can carry options, so a translation can choose a target per locale:

```json
{ "terms": "By signing up you accept the {#link to=|/terms|}terms{/link}." }
```

```svelte
<Rich parts={formatParts('signup:terms')}>
	{#snippet link(children, options)}
		<a href={internalPath(options.to)}>{@render children()}</a>
	{/snippet}
</Rich>
```

Options arrive as `{ to: '/terms' }`. They come from translation files, which translators and
translation services edit, so treat them as input: let through only what an attribute may hold.
For a link, only a path on your own site:

```ts
// a root-relative path, not `//host` or `/\host`, which browsers read as another site
const internalPath = (to: unknown) => {
	const path = String(to);
	return /^\/(?![/\\])/.test(path) ? localizeHref(path) : undefined;
};
```

## Nesting

Markup nests to any depth, and every level goes through its own snippet:

```json
{ "notice": "{#b}Save {#link}your draft{/link} before leaving{/b}" }
```

```svelte
<Rich parts={formatParts('editor:notice')}>
	{#snippet b(children)}<strong>{@render children()}</strong>{/snippet}
	{#snippet link(children)}<a href={localizeHref('/drafts')}>{@render children()}</a>{/snippet}
</Rich>
```

## Markup without a snippet

Markup that has no matching snippet renders its contents without a wrapper. An outdated
translation, or one that uses markup the component does not know yet, loses its formatting but
never its text. A closing tag with nothing to close is dropped; an unclosed one runs to the end of
the message.

## Naming markup

Markup names become snippet names, so they have to be valid identifiers: `{#link}` and
`{#termsLink}` work, `{#terms-link}` has no snippet that could receive it.

## Below `Rich`

`formatParts(key, params)` returns an array of parts:

```ts
type RichPart =
	| { type: 'text'; value: string }
	| { type: 'open' | 'close' | 'standalone'; name: string; options?: Record<string, unknown> };
```

Adjacent text arrives as one part, and interpolated values are already formatted into it. Use the
parts directly to render markup with machinery of your own, for example into a canvas or an email
template. A key with no message returns a single text part with the key, like `t()`.
