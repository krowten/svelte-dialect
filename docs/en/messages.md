---
title: 'MessageFormat 2 syntax: plurals, numbers, dates'
sidebar: Message files
description: Writing translations in MessageFormat 2 with svelte-dialect - keys and namespaces, placeholders, plurals, selectors, number, currency and date formatting, custom functions, and what a broken message does.
---

# Message files

## Layout and keys

Messages are JSON, one file per locale and namespace:

```
src/lib/messages/
  en/
    common.json
    checkout.json
  de/
    common.json
    checkout.json
```

The folder name is the locale, the file name the namespace. A key is `namespace:path`, where the
path is the key inside the file; nested objects become dot paths:

```json
// src/lib/messages/en/common.json
{
	"title": "Welcome",
	"nav": { "home": "Home", "about": "About us" }
}
```

```ts
t('common:title'); // "Welcome"
t('common:nav.about'); // "About us"
```

Everything after the first colon is the path, so a key inside a file may contain colons of its
own. Files are matched by the end of their path, `<locale>/<namespace>.json`, so the folder they
live in is up to you. How files get into the app (bundled, or loaded on demand) is on
[Loading messages](./sources.md).

## Placeholders

`{$name}` is replaced by the value passed under that name:

```json
{ "greeting": "Hello, {$name}!" }
```

```ts
t('common:greeting', { name: 'Kat' }); // "Hello, Kat!"
```

A message without any MessageFormat syntax is plain text and costs nothing to format. Literal
`{` and `}` in text are escaped as `\{` and `\}`, written `\\{` inside a JSON string.

## Plurals and selectors

`.match` picks a variant by the value. With `:number` the keys are the locale's plural categories,
`one`, `few`, `many` and so on, taken from the locale's own rules; `*` is the required catch-all:

```json
// src/lib/messages/en/cart.json
{
	"items": ".input {$count :number}\n.match $count\none {{{$count} item}}\n* {{{$count} items}}"
}
```

```json
// src/lib/messages/ru/cart.json
{
	"items": ".input {$count :number}\n.match $count\none {{{$count} товар}}\nfew {{{$count} товара}}\n* {{{$count} товаров}}"
}
```

```ts
t('cart:items', { count: 1 }); // en: "1 item", ru: "1 товар"
t('cart:items', { count: 3 }); // en: "3 items", ru: "3 товара"
```

An exact number beats a category: a variant keyed `0 {{Your cart is empty}}` wins for zero. Text
selects with `:string`, for example a gender or a status:

```json
{
	"invited": ".input {$gender :string}\n.match $gender\nfemale {{She invited you}}\nmale {{He invited you}}\n* {{They invited you}}"
}
```

Messages are one line in JSON, so line breaks are `\n`. The full syntax is in the
[MessageFormat 2 specification](https://messageformat.unicode.org/docs/quick-start/).

## Numbers, money and dates

Formatting goes through `Intl`, spelled in MessageFormat 2. The same message renders “€1,234.50”
in English and “1.234,50 €” in German, with nothing locale-specific in your code:

```json
{
	"total": "Total: {$amount :currency currency=EUR}",
	"due": "Due {$when :date length=long}",
	"progress": "{$share :percent} done",
	"distance": "{$km :unit unit=kilometer}"
}
```

```ts
t('checkout:total', { amount: 1234.5 }); // "Total: €1,234.50"
t('checkout:due', { when: new Date(2026, 8, 30) }); // "Due September 30, 2026"
```

Every message has these functions:

| Function    | Status   | Formats                                                    |
| ----------- | -------- | ---------------------------------------------------------- |
| `:number`   | required | a number; also selects plural categories                   |
| `:integer`  | required | a number rounded to an integer                             |
| `:offset`   | required | a number shifted by `add` or `subtract`, for plural offset |
| `:string`   | required | a string; also selects by exact text                       |
| `:currency` | draft    | money, with `currency=EUR`                                 |
| `:date`     | draft    | a date, with `length=short\|medium\|long\|full`            |
| `:time`     | draft    | a time of day                                              |
| `:datetime` | draft    | a date and time                                            |
| `:percent`  | draft    | a share as a percentage, `0.25` → “25%”                    |
| `:unit`     | draft    | a measurement, with `unit=kilometer`                       |

“Draft” is the status in the MessageFormat 2 specification: the function works, its options may
still change in a later version of the standard. The options of each are in the
[function reference](https://messageformat.unicode.org/docs/reference/functions/).

## Your own functions

The `functions` option adds functions to every message, or replaces a built-in one under the same
name. A function receives the formatting context, its options and the value, and returns a value
with `toString()`, and `toParts()` for [`formatParts` and `Rich`](./rich-text.md):

```ts
// src/lib/i18n.ts
import type { DialectFunction } from 'svelte-dialect';

import { createDialect } from 'svelte-dialect/kit';

// {$name :upper}: upper case by the rules of the message's locale ("i" → "İ" in Turkish)
const upper: DialectFunction = (context, _options, input) => {
	const locale = context.locales[0];
	const value = String(input ?? '').toLocaleUpperCase(locale);
	return {
		type: 'string',
		toString: () => value,
		toParts: () => [{ type: 'string', locale, value }]
	};
};

export const { t } = createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	functions: { upper }
});
```

```json
{ "shout": "Hello, {$name :upper}!" }
```

A value that has only `toString()` works in `t()`; in `formatParts` and `Rich` it renders as its
`{$name}` fallback. The function type comes from the
[messageformat](https://github.com/messageformat/messageformat/tree/main/mf2/messageformat) package,
re-exported as `DialectFunction`.

## Formatting outside messages

For a number or a date that is not part of a sentence, `formatNumber` and `formatDate` format in
the current locale with the `Intl` options you pass. Formatters are cached per locale and options:

```svelte
<script lang="ts">
	import { formatDate, formatNumber } from '#lib/i18n.ts';
</script>

<td>{formatNumber(1234.5, { style: 'currency', currency: 'EUR' })}</td>
<td>{formatDate(order.createdAt, { dateStyle: 'medium' })}</td>
```

Both are reactive like `t()`, and on the server they use the locale of the request being rendered.

## Fallbacks

A key missing from the current locale is looked up in related locales first, then in
`defaultLocale`. For `de-AT` with `de-DE` and `en` offered, the chain is `de-AT`, `de-DE`, `en`.
Only locales the app offers take part.

When no locale has the key, `t()` returns the key itself, so `common:titel` shows up on the page
as `common:titel` and `svelte-dialect check` reports it ([CLI](./cli.md#check)).

## When a message is broken

Nothing throws during rendering.

- A message that does not compile, such as an unclosed brace, renders as its key and is reported
  once with `console.warn`.
- A parameter the message needs but the call did not pass renders as its fallback, `{$name}`, and
  is reported each time.
- A function that is not registered, or cannot format its value, such as `:number` given
  `"abc"`, renders the fallback too.

The `onError` option receives all of these instead of the console, with the key and the locale, so
you can send them to your error tracking:

```ts
createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	onError: (error, { key, locale }) => reportToSentry(error, { key, locale })
});
```

[Typed keys](./typed-keys.md#strict-parameters) turn a missing parameter into a type error
before it reaches the page. Every message the library prints is listed on [Errors](./errors.md).

## Right-to-left languages

The direction of each locale comes from `Intl`: `handle` writes it into `dir="%dialect.dir%"`, and
`setLocale` updates `<html dir>` in the browser. For a direction of your own, such as one element
in another language, `getTextDirection(locale)` returns `'ltr'` or `'rtl'`.

A left-to-right name inside a right-to-left sentence can visually reorder the words around it.
`bidiIsolation: true` wraps every interpolated value in Unicode isolation marks to prevent that.
It is off by default because the marks are invisible characters that break exact string
comparison, which helps nobody when every locale is left-to-right.
