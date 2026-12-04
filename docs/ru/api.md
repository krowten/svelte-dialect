---
title: 'Справочник API svelte-dialect'
sidebar: Справочник API
description: Все экспорты svelte-dialect, svelte-dialect/kit и svelte-dialect/entries, все функции, которые возвращает createDialect, и все её опции — с сигнатурами, значениями по умолчанию и поведением при ошибках.
---

# Справочник API

## Точки входа

| Импорт                   | Для чего                                                                            |
| ------------------------ | ----------------------------------------------------------------------------------- |
| `svelte-dialect`         | Svelte без SvelteKit, а также компонент `Rich` и типы для всех                      |
| `svelte-dialect/kit`     | приложения на SvelteKit: `createDialect` с подключёнными базовым путём и навигацией |
| `svelte-dialect/entries` | `vite.config.ts`: `localizedEntries` без загрузки Svelte                            |
| `svelte-dialect/sv`      | дополнение для `npx sv add svelte-dialect`; приложения его не импортируют           |

`svelte-dialect/kit` реэкспортирует всё из `svelte-dialect`, так что приложению на Kit достаточно
импортировать только из него. `@sveltejs/kit` — необязательная peer-зависимость, она нужна только
для `svelte-dialect/kit`.

## createDialect

```ts
import { createDialect } from 'svelte-dialect';

function createDialect<K extends string = string, P = {}>(options: DialectOptions): Dialect;
```

Создаёт диалект по [опциям](#опции) и возвращает функции, описанные ниже. Вызывайте один раз, на
уровне модуля в `src/lib/i18n.ts`, и экспортируйте то, что используете. `K` — объединение известных
ключей сообщений, `P` — параметры по ключам; оба генерирует [`typegen`](./typed-keys.md).

Неизвестный источник в `strategy` выводится предупреждением и пропускается. В браузере функция сразу
определяет локаль и выставляет `<html lang>` и `dir`.

## createDialect из `svelte-dialect/kit`

```ts
import { createDialect } from 'svelte-dialect/kit';
```

Та же функция с двумя опциями, заполненными из SvelteKit: `base` из `paths.base` и `currentUrl` из
`page.url` в `$app/state`, чтобы локаль следовала за клиентской навигацией между адресами с
префиксами. Опции, которые вы передаёте сами, важнее обеих.

## Что возвращает createDialect

### t

```ts
t(key: K | string, params?: Record<string, unknown>): string
```

Форматирует сообщение `key` (`namespace:path`) в текущей локали. Реактивна: компонент или
`$derived`, который её вызывает, перезапускается при смене локали или загрузке неймспейса. На
сервере, внутри запроса, прошедшего через `handle`, использует локаль этого запроса.

Возвращает сам ключ, если сообщения нет ни в одной локали или оно не компилируется; пропущенный
параметр или значение, которое функция не может отформатировать, выводятся как `{$name}`.
Исключений не бросает, см. [Ошибки](./errors.md#сообщения). С
[`MessageParams`](./typed-keys.md#строгие-параметры) ключи с параметрами их требуют.

### formatParts

```ts
formatParts(key: K | string, params?: Record<string, unknown>): RichPart[]
```

Сообщение в виде частей вместо одной строки: текст и разметка MessageFormat 2 как части `open`,
`close` и `standalone`. Передайте результат в [`Rich`](#rich). Поиск, запасные локали и поведение
при ошибках — как у `t()`; отсутствующий ключ возвращает `[{ type: 'text', value: key }]`.

### formatNumber

```ts
formatNumber(value: number, options?: Intl.NumberFormatOptions): string
```

`Intl.NumberFormat` в текущей локали. Форматтеры кешируются по локали и опциям. Реактивна и на
сервере работает в локали запроса, как `t()`.

### formatDate

```ts
formatDate(value: Date | number, options?: Intl.DateTimeFormatOptions): string
```

`Intl.DateTimeFormat` в текущей локали, с кешем и реактивностью, как у `formatNumber`.

### loadTranslations

```ts
loadTranslations(namespaces: string | string[], options?: { reload?: boolean }): Promise<{ t }>
```

Убеждается, что неймспейсы загружены для текущей локали, и возвращает `{ t }` — ту же `t`, что
выше. Также загружает неймспейсы запасных локалей, которые приходят из ленивого glob. Уже
загруженные неймспейсы разрешаются сразу; параллельные вызовы делят один вызов загрузчика на локаль
и неймспейс. `reload: true` загружает заново и заменяет загруженное.

Отклоняется с ошибкой загрузчика, если неймспейс текущей локали не загрузился, и с «no loader
configured», если у неймспейса нет источника. Сбои запасных локалей только выводят предупреждение.
См. [Загрузка сообщений](./sources.md).

### getLocale

```ts
getLocale(): string
```

Текущая локаль: на сервере внутри `handle` — локаль запроса, иначе — клиента. В браузере реактивна.

### setLocale

```ts
setLocale(locale: string, options?: { reload?: boolean; persist?: boolean }): void
```

Переключает локаль. В браузере также:

- обновляет `<html lang>` и `dir`;
- сохраняет локаль, если не передано `persist: false`: в куки, когда в стратегии есть `'cookie'`,
  и через `set` каждого [собственного источника](./strategy.md#собственный-источник);
- при `routing: true` переходит на текущую страницу под новым префиксом с полной загрузкой страницы,
  если не передано `reload: false`.

Все `t()` перерисовываются, и, если локаль изменилась, вызываются слушатели
[`onLocaleChange`](#onlocalechange). Локаль, которая не предлагается и не является локалью по
умолчанию, игнорируется с предупреждением, и ничего не сохраняется.

### onLocaleChange

```ts
onLocaleChange(listener: (locale: string) => void): () => void
```

Вызывает `listener` с новой локалью после каждой смены текущей локали, что бы её ни вызвало:
`setLocale`, переход на другой префикс или `configure`, убравшая текущую локаль. Не вызывается для
локали, определённой при старте, и когда `setLocale` выставляет уже текущую локаль. Возвращает
функцию, которая удаляет слушателя. Слушатель, бросивший исключение, попадает в лог и не мешает
остальным. Для кода вне реактивности Svelte; компоненты могут читать `getLocale()`.

### negotiate

```ts
negotiate(tags: string | readonly string[]): string | undefined
```

Предложенная локаль, которая лучше всего подходит к языковому тегу, списку тегов или значению
`Accept-Language`, либо `undefined`. Сначала точные совпадения по всему списку, затем родственные
локали: `de-AT` находит `de-DE`, если `de-AT` не предлагается. `q=0` исключает тег. То же
сопоставление, что у источников `header` и `navigator`, — для языка, который приходит иным путём.

```ts
negotiate(['fr-FR', 'de-AT']); // 'de' when 'de' is offered and 'fr' is not
negotiate('de-CH,de;q=0.9,en;q=0.8'); // the header form
```

### configure

```ts
configure(config: { defaultLocale?: string; locales?: string[] }): void
```

Заменяет предложенные локали, локаль по умолчанию или обе после `createDialect`. `locales` заменяет
список (дубликаты отбрасываются); `defaultLocale` должна входить в результат; каждое значение должно
выглядеть как языковой тег. Некорректный ввод ничего не меняет и выводит предупреждение. Если текущая
локаль больше не предлагается, диалект переключается на локаль по умолчанию. См.
[Локали, определяемые во время работы](./strategy.md#локали-определяемые-во-время-работы).

### locales

```ts
locales: string[]
```

Предложенные локали: опция `locales` или папки, найденные в `messages`. Живой массив, который
`configure` меняет на месте, так что ссылка, взятая при импорте, остаётся актуальной.

### getTextDirection

```ts
getTextDirection(locale?: string): 'ltr' | 'rtl'
```

Направление письма локали, по умолчанию текущей, из `Intl`.

### localizeHref

```ts
localizeHref(path: string, locale?: string): string
```

Адрес `path` в локали `locale` (по умолчанию текущей): без префикса для локали по умолчанию, с
`/<locale>` перед путём для остальных, с базовым путём. Сохраняет query и хеш и заменяет префикс,
который в пути уже есть. Возвращает `path` без изменений без `routing` и для всего, что не является
путём от корня: внешних и protocol-relative URL, относительных путей, `#hash` и `mailto:`. См.
[Ссылки](./routing.md#ссылки).

### localizedEntries

```ts
localizedEntries(paths: string[]): ('*' | `/${string}`)[]
```

Пути, за каждым из которых следует его адрес в каждой другой предложенной локали, — для
`prerender.entries`. Без `routing` возвращает пути как есть. Отдельная версия из
[`svelte-dialect/entries`](#localizedentries-из-svelte-dialectentries) принимает локали аргументом
и импортируется в `vite.config.ts`.

### handle

```ts
handle: Handle;
```

Серверный хук для `src/hooks.server.ts`. Для каждого запроса он:

1. перенаправляет загрузку страницы с префиксом локали по умолчанию (`/en/about`) на адрес без
   префикса кодом 308;
2. с `detectOnBarePath` перенаправляет загрузку страницы без префикса на локаль посетителя кодом 307
   и обновляет куки при посещении адресов с префиксом;
3. выбирает локаль запроса по [стратегии](./strategy.md);
4. рендерит страницу внутри этой локали, так что `t()` и `getLocale()` отвечают только для этого
   запроса;
5. заменяет `%dialect.lang%` и `%dialect.dir%` в `app.html`;
6. добавляет `Vary: Accept-Language` и `Vary: Cookie`, когда эти источники есть в стратегии.

С другими хуками соединяйте его через `sequence`.

### reroute

```ts
reroute: Reroute;
```

Универсальный хук для `src/hooks.ts`. При `routing: true` возвращает путь без префикса локали (с
базовым путём), чтобы SvelteKit сопоставил `/de/about` с `src/routes/about`. Без роутинга возвращает
путь без изменений.

## Rich

```svelte
<Rich parts={formatParts('home:cta')}>
	{#snippet link(children, options)}<a href="/docs">{@render children()}</a>{/snippet}
</Rich>
```

| Проп             | Тип                                           | Описание                                                |
| ---------------- | --------------------------------------------- | ------------------------------------------------------- |
| `parts`          | `RichPart[]`                                  | Результат `formatParts`.                                |
| любое другое имя | `Snippet<[Snippet, Record<string, unknown>]>` | Рендерит разметку с этим именем: её содержимое и опции. |

Разметка без подходящего сниппета выводит своё содержимое. Закрывающий тег, которому нечего
закрывать, отбрасывается; незакрытый действует до конца. Текст экранируется. См.
[Разметка в переводах](./rich-text.md).

## localizedEntries из `svelte-dialect/entries`

```ts
import { localizedEntries } from 'svelte-dialect/entries';

localizedEntries(
	paths: string[],
	options: { locales: string[]; defaultLocale: string }
): ('*' | `/${string}`)[]
```

Каждый путь, за которым следует тот же путь под префиксом каждой локали, кроме локали по умолчанию.
`'*'` остаётся `'*'` и добавляет корень каждой локали, откуда краулер находит остальное. Пути
возвращаются без базового пути, потому что SvelteKit добавляет его к точкам входа пререндеринга сам.
Обычный TypeScript без импортов, поэтому загружается в `vite.config.ts`.

```ts
localizedEntries(['/', '/about'], { locales: ['en', 'de'], defaultLocale: 'en' });
// ['/', '/de', '/about', '/de/about']
```

## Опции

### messages

`Record<string, unknown>`, по умолчанию `{}`. Результат `import.meta.glob` по файлам сообщений или
несколько таких результатов, развёрнутых вместе. Ключи должны оканчиваться на
`<locale>/<namespace>.json`; остальные пропускаются. Значения — модули или обычные объекты
(загружены сразу) либо функции, возвращающие их промис (лениво, при первом обращении). Имена папок
дают `locales` по умолчанию. См. [Загрузка сообщений](./sources.md).

### defaultLocale

`string`, обязательная. Локаль адресов без префикса при роутинге, последнее звено каждой цепочки
запасных локалей и ответ, когда ни один источник не называет предложенную локаль.

### locales (опция)

`string[]`, по умолчанию — локали, найденные в `messages`. Предложенные локали. Задайте её, когда
сообщения приходят из `loader` и папок, из которых их можно прочитать, нет.

### routing

`boolean`, по умолчанию `false`. Помещает каждую локаль, кроме локали по умолчанию, под префикс в
пути. Требует `reroute` в `src/hooks.ts`. См. [Локаль в URL](./routing.md).

### strategy

`(LocaleSource | CustomLocaleSource)[]`, по умолчанию
`['url', 'cookie', 'lang', 'header', 'navigator', 'default']`. Где по порядку искать локаль и куда
`setLocale` её сохраняет. См. [Выбор локали](./strategy.md).

### cookie

`string | CookieOptions`, по умолчанию `'dialect'`. Имя куки локали или
`{ name?, maxAge?, domain?, secure? }`. Используется, только пока в `strategy` есть `'cookie'`. См.
[Куки](./strategy.md#куки).

### loader

`({ locale, namespace }) => Promise<Record<string, unknown>>`. Загружает неймспейс, который не
покрывает ни один glob. Может вернуть модуль с экспортом `default`. См.
[Из своего API](./sources.md#из-своего-api).

### detectOnBarePath

`boolean`, по умолчанию `false`. При роутинге перенаправляет загрузку страницы без префикса на
локаль посетителя кодом 307. См.
[Редирект с адресов без префикса](./routing.md#редирект-с-адресов-без-префикса).

### base

`string`, по умолчанию `''`. Базовый путь приложения в подкаталоге. `svelte-dialect/kit` берёт его
из `paths.base`; задавайте сами только без SvelteKit. Завершающий слеш убирается.

### currentUrl

`() => { pathname: string }`. Реактивное чтение текущего URL, благодаря которому локаль следует за
клиентской навигацией при роутинге. `svelte-dialect/kit` подставляет `page.url`; без SvelteKit не
задавайте её или передайте аналог из своего роутера.

### bidiIsolation

`boolean`, по умолчанию `false`. Оборачивает каждое подставленное значение в символы изоляции
Unicode, чтобы текст в одном направлении не переставлял предложение в другом. Включите, если у вас
есть локаль с письмом справа налево. См.
[Языки с письмом справа налево](./messages.md#языки-с-письмом-справа-налево).

### functions

`Record<string, DialectFunction>`. Функции MessageFormat 2, добавляемые во все сообщения;
существующее имя заменяет встроенную функцию. См. [Свои функции](./messages.md#свои-функции).

### onError

`(error: unknown, context: { key: string; locale: string }) => void`. Получает все ошибки сообщений
(сообщение не компилируется, пропущен параметр, функция не может отформатировать значение) вместо
консоли. См. [Ошибки](./errors.md#сообщения).

## Типы

Все экспортируются из `svelte-dialect` и `svelte-dialect/kit`:

| Тип                  | Форма                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `DialectOptions`     | [Опции](#опции) `createDialect`.                                                                                                     |
| `DialectConfig`      | `{ defaultLocale?: string; locales?: string[] }`, аргумент `configure`.                                                              |
| `LocaleSource`       | `'url' \| 'cookie' \| 'lang' \| 'header' \| 'navigator' \| 'default'`                                                                |
| `CustomLocaleSource` | `{ get?: () => string \| null \| undefined; set?: (locale: string) => void \| Promise<void> }`                                       |
| `CookieOptions`      | `{ name?: string; maxAge?: number; domain?: string; secure?: boolean }`                                                              |
| `MessageLoader`      | `(params: { locale: string; namespace: string }) => Promise<Record<string, unknown>>`                                                |
| `DialectFunction`    | Функция MessageFormat 2: `(context, options, input) => MessageValue`.                                                                |
| `RichPart`           | `{ type: 'text'; value: string }` или `{ type: 'open' \| 'close' \| 'standalone'; name: string; options?: Record<string, unknown> }` |
