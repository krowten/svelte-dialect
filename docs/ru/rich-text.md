---
title: Разметка в переводах Svelte через сниппеты
sidebar: Разметка в переводах
description: Ссылки, жирный текст и компоненты внутри переведённых сообщений, которые рендерятся через сниппеты Svelte, а не через сырой HTML, — с опциями, вложенностью и безопасной обработкой лишней разметки.
---

# Разметка в переводах

Ссылка внутри переведённого предложения — классическая задача i18n: разбейте предложение на три
ключа, и переводчик потеряет порядок слов; положите HTML в перевод — и придётся выводить строки через
`{@html}`. В MessageFormat 2 есть разметка ровно для этого, а компонент `Rich` рендерит её через
сниппеты Svelte.

## Разметка в сообщении

```json
// src/lib/messages/en/home.json
{ "cta": "Read {#link}the docs{/link} before you ship" }
```

```json
// src/lib/messages/de/home.json
{ "cta": "Lies {#link}die Doku{/link}, bevor du live gehst" }
```

`{#link}` открывает разметку с именем `link`, `{/link}` закрывает её, `{#br/}` стоит отдельно. Имена
выбираете вы, а где разметка окажется, решает перевод.

## Рендеринг

`formatParts` форматирует сообщение в части, а `Rich` рендерит их, передавая каждый фрагмент разметки
в сниппет с тем же именем:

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

Сниппет получает два аргумента: сниппет, который рендерит содержимое разметки, и опции разметки.
Текст и подставленные значения экранируются, как любой текст в Svelte, так что перевод не может
внедрить HTML.

`formatParts` принимает те же аргументы, что и `t()`, включая параметры:
`formatParts('home:welcome', { name })`.

## Опции

Разметка может нести опции, чтобы перевод выбирал цель для каждой локали:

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

Опции приходят как `{ to: '/terms' }`. Они берутся из файлов переводов, которые правят переводчики и
сервисы переводов, поэтому относитесь к ним как к входным данным: пропускайте только то, что может
стоять в атрибуте. Для ссылки — только путь на вашем собственном сайте:

```ts
// a root-relative path, not `//host` or `/\host`, which browsers read as another site
const internalPath = (to: unknown) => {
	const path = String(to);
	return /^\/(?![/\\])/.test(path) ? localizeHref(path) : undefined;
};
```

## Вложенность

Разметка вкладывается на любую глубину, и каждый уровень проходит через свой сниппет:

```json
{ "notice": "{#b}Save {#link}your draft{/link} before leaving{/b}" }
```

```svelte
<Rich parts={formatParts('editor:notice')}>
	{#snippet b(children)}<strong>{@render children()}</strong>{/snippet}
	{#snippet link(children)}<a href={localizeHref('/drafts')}>{@render children()}</a>{/snippet}
</Rich>
```

## Разметка без сниппета

Разметка, для которой нет подходящего сниппета, выводит своё содержимое без обёртки. Устаревший
перевод или перевод с разметкой, которую компонент ещё не знает, теряет форматирование, но не текст.
Закрывающий тег, которому нечего закрывать, отбрасывается; незакрытый действует до конца сообщения.

## Имена разметки

Имена разметки становятся именами сниппетов, поэтому они должны быть корректными идентификаторами:
`{#link}` и `{#termsLink}` работают, а для `{#terms-link}` не может быть сниппета.

## Под `Rich`

`formatParts(key, params)` возвращает массив частей:

```ts
type RichPart =
	| { type: 'text'; value: string }
	| { type: 'open' | 'close' | 'standalone'; name: string; options?: Record<string, unknown> };
```

Соседний текст приходит одной частью, а подставленные значения уже отформатированы внутри неё.
Используйте части напрямую, чтобы рендерить разметку своими средствами, например в canvas или в
шаблон письма. Ключ без сообщения возвращает одну текстовую часть с ключом, как `t()`.
