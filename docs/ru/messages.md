---
title: 'Синтаксис MessageFormat 2: множественное число, числа, даты'
sidebar: Файлы сообщений
description: Переводы на MessageFormat 2 в svelte-dialect — ключи и неймспейсы, плейсхолдеры, множественное число, выбор вариантов, числа, валюты и даты, свои функции и поведение сломанного сообщения.
---

# Файлы сообщений

## Структура и ключи

Сообщения хранятся в JSON, по одному файлу на локаль и неймспейс:

```
src/lib/messages/
  en/
    common.json
    checkout.json
  de/
    common.json
    checkout.json
```

Имя папки — это локаль, имя файла — неймспейс. Ключ имеет вид `namespace:path`, где путь — это ключ
внутри файла; вложенные объекты превращаются в пути через точку:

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

Путём считается всё после первого двоеточия, так что ключ внутри файла может сам содержать
двоеточия. Файлы распознаются по концу пути, `<locale>/<namespace>.json`, поэтому папку, где они
лежат, вы выбираете сами. Как файлы попадают в приложение (в сборку или по требованию), описано на
странице [Загрузка сообщений](./sources.md).

## Плейсхолдеры

`{$name}` заменяется значением, переданным под этим именем:

```json
{ "greeting": "Hello, {$name}!" }
```

```ts
t('common:greeting', { name: 'Kat' }); // "Hello, Kat!"
```

Сообщение без синтаксиса MessageFormat — это простой текст, и его форматирование ничего не стоит.
Буквальные `{` и `}` в тексте экранируются как `\{` и `\}`, внутри строки JSON — `\\{`.

## Множественное число и выбор

`.match` выбирает вариант по значению. С `:number` ключами служат категории множественного числа
локали — `one`, `few`, `many` и другие — по правилам самой локали; `*` — обязательный вариант
«для всего остального»:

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

Точное число важнее категории: вариант с ключом `0 {{Your cart is empty}}` выигрывает для нуля.
Текст выбирается через `:string`, например пол или статус:

```json
{
	"invited": ".input {$gender :string}\n.match $gender\nfemale {{She invited you}}\nmale {{He invited you}}\n* {{They invited you}}"
}
```

В JSON сообщение занимает одну строку, поэтому переносы записываются как `\n`. Полный синтаксис —
в [спецификации MessageFormat 2](https://messageformat.unicode.org/docs/quick-start/).

## Числа, деньги и даты

Форматирование идёт через `Intl`, записанный на языке MessageFormat 2. Одно и то же сообщение
выводит «€1,234.50» по-английски и «1.234,50 €» по-немецки, и в вашем коде нет ничего, что зависело
бы от локали:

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

Эти функции доступны в любом сообщении:

| Функция     | Статус       | Что форматирует                                        |
| ----------- | ------------ | ------------------------------------------------------ |
| `:number`   | обязательная | число; также выбирает категорию множественного числа   |
| `:integer`  | обязательная | число, округлённое до целого                           |
| `:offset`   | обязательная | число, сдвинутое на `add` или `subtract`, для смещения |
| `:string`   | обязательная | строку; также выбирает по точному тексту               |
| `:currency` | черновик     | деньги, с `currency=EUR`                               |
| `:date`     | черновик     | дату, с `length=short\|medium\|long\|full`             |
| `:time`     | черновик     | время суток                                            |
| `:datetime` | черновик     | дату и время                                           |
| `:percent`  | черновик     | долю в процентах, `0.25` → «25%»                       |
| `:unit`     | черновик     | величину с единицей измерения, с `unit=kilometer`      |

«Черновик» — статус в спецификации MessageFormat 2: функция работает, но её опции ещё могут
измениться в следующей версии стандарта. Опции каждой функции — в
[справочнике функций](https://messageformat.unicode.org/docs/reference/functions/).

## Свои функции

Опция `functions` добавляет функции во все сообщения или заменяет встроенную функцию с тем же
именем. Функция получает контекст форматирования, свои опции и значение и возвращает значение с
`toString()`, а для [`formatParts` и `Rich`](./rich-text.md) — ещё и с `toParts()`:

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

Значение только с `toString()` работает в `t()`, а в `formatParts` и `Rich` выводится как
запасной текст `{$name}`. Тип функции взят из пакета
[messageformat](https://github.com/messageformat/messageformat/tree/main/mf2/messageformat) и
реэкспортирован как `DialectFunction`.

## Форматирование вне сообщений

Для числа или даты вне предложения `formatNumber` и `formatDate` форматируют в текущей локали с
переданными опциями `Intl`. Форматтеры кешируются по локали и опциям:

```svelte
<script lang="ts">
	import { formatDate, formatNumber } from '#lib/i18n.ts';
</script>

<td>{formatNumber(1234.5, { style: 'currency', currency: 'EUR' })}</td>
<td>{formatDate(order.createdAt, { dateStyle: 'medium' })}</td>
```

Обе функции реактивны, как `t()`, а на сервере используют локаль обрабатываемого запроса.

## Запасные локали

Ключ, которого нет в текущей локали, сначала ищется в родственных локалях, затем в
`defaultLocale`. Для `de-AT` при предложенных `de-DE` и `en` цепочка такая: `de-AT`, `de-DE`, `en`.
Участвуют только локали, которые предлагает приложение.

Если ключа нет ни в одной локали, `t()` возвращает сам ключ: `common:titel` так и появится на
странице как `common:titel`, а `svelte-dialect check` о нём сообщит ([CLI](./cli.md#check)).

## Когда сообщение сломано

Во время рендеринга ничего не бросает исключений.

- Сообщение, которое не компилируется, например с незакрытой скобкой, выводится как ключ, и о нём
  один раз сообщается через `console.warn`.
- Параметр, который нужен сообщению, но не передан в вызове, выводится как запасной текст
  `{$name}`, и об этом сообщается каждый раз.
- Функция, которая не зарегистрирована или не может отформатировать значение (например, `:number`
  получил `"abc"`), тоже выводит запасной текст.

Опция `onError` получает всё это вместо консоли, вместе с ключом и локалью, чтобы вы могли отправить
ошибки в свой трекер:

```ts
createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	onError: (error, { key, locale }) => reportToSentry(error, { key, locale })
});
```

[Типизированные ключи](./typed-keys.md#строгие-параметры) превращают пропущенный параметр в ошибку
типов ещё до страницы. Все сообщения библиотеки перечислены на странице [Ошибки](./errors.md).

## Языки с письмом справа налево

Направление каждой локали берётся из `Intl`: `handle` записывает его в `dir="%dialect.dir%"`, а
`setLocale` обновляет `<html dir>` в браузере. Чтобы задать направление самостоятельно, например
для одного элемента на другом языке, `getTextDirection(locale)` возвращает `'ltr'` или `'rtl'`.

Имя, написанное слева направо внутри предложения, написанного справа налево, может визуально
переставить слова вокруг себя. `bidiIsolation: true` оборачивает каждое подставленное значение в
символы изоляции Unicode, чтобы этого не случилось. По умолчанию опция выключена: эти символы
невидимы и ломают точное сравнение строк, что никому не нужно, когда все локали пишутся слева
направо.
