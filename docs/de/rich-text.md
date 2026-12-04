---
title: Rich-Text-Übersetzungen in Svelte mit Snippets
sidebar: Rich Text
description: Links, fetter Text und Komponenten in übersetzten Messages, gerendert über Svelte-Snippets statt rohem HTML, mit Optionen, Verschachtelung und sicherem Umgang mit fehlendem Markup.
---

# Rich Text

Ein Link mitten in einem übersetzten Satz ist das klassische i18n-Problem: Teile den Satz in drei
Schlüssel, und der Übersetzer verliert die Wortstellung; leg HTML in die Übersetzung, und du renderst
Strings mit `{@html}`. MessageFormat 2 hat genau dafür Markup, und die Komponente `Rich` rendert es
über Svelte-Snippets.

## Markup in einer Message

```json
// src/lib/messages/en/home.json
{ "cta": "Read {#link}the docs{/link} before you ship" }
```

```json
// src/lib/messages/de/home.json
{ "cta": "Lies {#link}die Doku{/link}, bevor du live gehst" }
```

`{#link}` öffnet Markup namens `link`, `{/link}` schließt es, `{#br/}` steht für sich. Die Namen
wählst du; wo das Markup hingehört, entscheidet die Übersetzung.

## Rendern

`formatParts` formatiert die Message in Teile, und `Rich` rendert sie, wobei jedes Stück Markup an
das Snippet gleichen Namens geht:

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

Ein Snippet bekommt zwei Argumente: ein Snippet, das den Inhalt des Markups rendert, und die Optionen
des Markups. Text und eingesetzte Werte werden wie jeder Text in Svelte maskiert, eine Übersetzung
kann also kein HTML einschleusen.

`formatParts` nimmt dieselben Argumente wie `t()`, Parameter eingeschlossen:
`formatParts('home:welcome', { name })`.

## Optionen

Markup kann Optionen tragen, sodass eine Übersetzung pro Locale ein Ziel wählen kann:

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

Die Optionen kommen als `{ to: '/terms' }` an. Sie stammen aus Übersetzungsdateien, die Übersetzer
und Übersetzungsdienste bearbeiten, behandle sie also als Eingabe: Lass nur durch, was ein Attribut
enthalten darf. Für einen Link nur einen Pfad auf deiner eigenen Seite:

```ts
// a root-relative path, not `//host` or `/\host`, which browsers read as another site
const internalPath = (to: unknown) => {
	const path = String(to);
	return /^\/(?![/\\])/.test(path) ? localizeHref(path) : undefined;
};
```

## Verschachtelung

Markup lässt sich beliebig tief verschachteln, und jede Ebene geht durch ihr eigenes Snippet:

```json
{ "notice": "{#b}Save {#link}your draft{/link} before leaving{/b}" }
```

```svelte
<Rich parts={formatParts('editor:notice')}>
	{#snippet b(children)}<strong>{@render children()}</strong>{/snippet}
	{#snippet link(children)}<a href={localizeHref('/drafts')}>{@render children()}</a>{/snippet}
</Rich>
```

## Markup ohne Snippet

Markup ohne passendes Snippet rendert seinen Inhalt ohne Hülle. Eine veraltete Übersetzung oder eine,
die Markup verwendet, das die Komponente noch nicht kennt, verliert ihre Formatierung, aber nie ihren
Text. Ein schließendes Tag, das nichts zu schließen hat, fällt weg; ein nicht geschlossenes reicht bis
zum Ende der Message.

## Markup benennen

Markup-Namen werden zu Snippet-Namen, sie müssen also gültige Bezeichner sein: `{#link}` und
`{#termsLink}` funktionieren, für `{#terms-link}` gibt es kein Snippet, das es empfangen könnte.

## Unter `Rich`

`formatParts(key, params)` gibt ein Array von Teilen zurück:

```ts
type RichPart =
	| { type: 'text'; value: string }
	| { type: 'open' | 'close' | 'standalone'; name: string; options?: Record<string, unknown> };
```

Benachbarter Text kommt als ein Teil an, und eingesetzte Werte sind darin bereits formatiert. Nutze
die Teile direkt, um Markup mit eigenen Mitteln zu rendern, etwa in ein Canvas oder eine
E-Mail-Vorlage. Ein Schlüssel ohne Message liefert einen einzigen Textteil mit dem Schlüssel, wie
`t()`.
