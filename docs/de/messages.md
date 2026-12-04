---
title: 'MessageFormat-2-Syntax: Plural, Zahlen, Datum'
sidebar: Message-Dateien
description: Übersetzungen in MessageFormat 2 mit svelte-dialect - Schlüssel und Namespaces, Platzhalter, Plural, Auswahl, Zahlen-, Währungs- und Datumsformatierung, eigene Funktionen und was eine kaputte Message tut.
---

# Message-Dateien

## Aufbau und Schlüssel

Messages sind JSON, eine Datei pro Locale und Namespace:

```
src/lib/messages/
  en/
    common.json
    checkout.json
  de/
    common.json
    checkout.json
```

Der Ordnername ist die Locale, der Dateiname der Namespace. Ein Schlüssel ist `namespace:path`,
wobei der Pfad der Schlüssel in der Datei ist; verschachtelte Objekte werden zu Pfaden mit Punkten:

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

Alles nach dem ersten Doppelpunkt ist der Pfad, ein Schlüssel in einer Datei darf also selbst
Doppelpunkte enthalten. Dateien werden am Ende ihres Pfads erkannt, `<locale>/<namespace>.json`, den
Ordner, in dem sie liegen, wählst du also selbst. Wie Dateien in die App kommen (gebündelt oder bei
Bedarf), steht unter [Messages laden](./sources.md).

## Platzhalter

`{$name}` wird durch den Wert ersetzt, der unter diesem Namen übergeben wird:

```json
{ "greeting": "Hello, {$name}!" }
```

```ts
t('common:greeting', { name: 'Kat' }); // "Hello, Kat!"
```

Eine Message ohne MessageFormat-Syntax ist einfacher Text und kostet beim Formatieren nichts.
Wörtliche `{` und `}` im Text maskierst du als `\{` und `\}`, in einem JSON-String als `\\{`.

## Plural und Auswahl

`.match` wählt eine Variante nach dem Wert. Mit `:number` sind die Schlüssel die Pluralkategorien
der Locale, `one`, `few`, `many` und so weiter, nach den Regeln der Locale selbst; `*` ist die
erforderliche Variante für alles andere:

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

Eine exakte Zahl schlägt eine Kategorie: Eine Variante mit dem Schlüssel `0 {{Your cart is empty}}`
gewinnt bei null. Text wählst du mit `:string` aus, etwa ein Geschlecht oder einen Status:

```json
{
	"invited": ".input {$gender :string}\n.match $gender\nfemale {{She invited you}}\nmale {{He invited you}}\n* {{They invited you}}"
}
```

In JSON steht eine Message auf einer Zeile, Zeilenumbrüche sind also `\n`. Die vollständige Syntax
steht in der [MessageFormat-2-Spezifikation](https://messageformat.unicode.org/docs/quick-start/).

## Zahlen, Geld und Datum

Formatiert wird über `Intl`, in MessageFormat-2-Schreibweise. Dieselbe Message rendert „€1,234.50“
auf Englisch und „1.234,50 €“ auf Deutsch, ohne dass in deinem Code etwas Locale-spezifisch ist:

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

Jede Message hat diese Funktionen:

| Funktion    | Status       | Formatiert                                                        |
| ----------- | ------------ | ----------------------------------------------------------------- |
| `:number`   | erforderlich | eine Zahl; wählt auch Pluralkategorien                            |
| `:integer`  | erforderlich | eine auf eine ganze Zahl gerundete Zahl                           |
| `:offset`   | erforderlich | eine um `add` oder `subtract` verschobene Zahl, für Plural-Offset |
| `:string`   | erforderlich | einen String; wählt auch nach exaktem Text                        |
| `:currency` | Entwurf      | Geld, mit `currency=EUR`                                          |
| `:date`     | Entwurf      | ein Datum, mit `length=short\|medium\|long\|full`                 |
| `:time`     | Entwurf      | eine Uhrzeit                                                      |
| `:datetime` | Entwurf      | Datum und Uhrzeit                                                 |
| `:percent`  | Entwurf      | einen Anteil als Prozent, `0.25` → „25%“                          |
| `:unit`     | Entwurf      | eine Messgröße, mit `unit=kilometer`                              |

„Entwurf“ ist der Status in der MessageFormat-2-Spezifikation: Die Funktion arbeitet, ihre Optionen
können sich in einer späteren Version des Standards noch ändern. Die Optionen jeder Funktion stehen
in der [Funktionsreferenz](https://messageformat.unicode.org/docs/reference/functions/).

## Eigene Funktionen

Die Option `functions` fügt jeder Message Funktionen hinzu oder ersetzt eine eingebaute Funktion
gleichen Namens. Eine Funktion bekommt den Formatierungskontext, ihre Optionen und den Wert und gibt
einen Wert mit `toString()` zurück, für [`formatParts` und `Rich`](./rich-text.md) auch mit
`toParts()`:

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

Ein Wert, der nur `toString()` hat, funktioniert in `t()`; in `formatParts` und `Rich` erscheint er
als sein Fallback `{$name}`. Der Funktionstyp stammt aus dem Paket
[messageformat](https://github.com/messageformat/messageformat/tree/main/mf2/messageformat) und wird
als `DialectFunction` re-exportiert.

## Formatieren außerhalb von Messages

Für eine Zahl oder ein Datum, das nicht Teil eines Satzes ist, formatieren `formatNumber` und
`formatDate` in der aktuellen Locale mit den `Intl`-Optionen, die du übergibst. Die Formatter werden
pro Locale und Optionen zwischengespeichert:

```svelte
<script lang="ts">
	import { formatDate, formatNumber } from '#lib/i18n.ts';
</script>

<td>{formatNumber(1234.5, { style: 'currency', currency: 'EUR' })}</td>
<td>{formatDate(order.createdAt, { dateStyle: 'medium' })}</td>
```

Beide sind reaktiv wie `t()` und verwenden auf dem Server die Locale der gerade gerenderten Anfrage.

## Fallbacks

Ein Schlüssel, der in der aktuellen Locale fehlt, wird zuerst in verwandten Locales gesucht, dann in
`defaultLocale`. Für `de-AT` mit angebotenen `de-DE` und `en` ist die Kette `de-AT`, `de-DE`, `en`.
Es zählen nur Locales, die die App anbietet.

Hat keine Locale den Schlüssel, gibt `t()` den Schlüssel selbst zurück: `common:titel` erscheint auf
der Seite als `common:titel`, und `svelte-dialect check` meldet ihn ([CLI](./cli.md#check)).

## Wenn eine Message kaputt ist

Beim Rendern wird nie eine Ausnahme geworfen.

- Eine Message, die sich nicht kompilieren lässt, etwa mit einer offenen Klammer, erscheint als ihr
  Schlüssel und wird einmal mit `console.warn` gemeldet.
- Ein Parameter, den die Message braucht, der Aufruf aber nicht übergibt, erscheint als Fallback
  `{$name}` und wird jedes Mal gemeldet.
- Eine Funktion, die nicht registriert ist oder ihren Wert nicht formatieren kann, etwa `:number` mit
  `"abc"`, rendert ebenfalls den Fallback.

Die Option `onError` bekommt all das statt der Konsole, zusammen mit Schlüssel und Locale, damit du
es an dein Error-Tracking schicken kannst:

```ts
createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	onError: (error, { key, locale }) => reportToSentry(error, { key, locale })
});
```

[Typisierte Schlüssel](./typed-keys.md#strikte-parameter) machen einen fehlenden Parameter zu einem
Typfehler, bevor er die Seite erreicht. Alle Meldungen der Bibliothek stehen unter
[Fehler](./errors.md).

## Rechts-nach-links-Sprachen

Die Richtung jeder Locale kommt aus `Intl`: `handle` schreibt sie in `dir="%dialect.dir%"`, und
`setLocale` aktualisiert `<html dir>` im Browser. Für eine eigene Richtung, etwa für ein Element in
einer anderen Sprache, gibt `getTextDirection(locale)` `'ltr'` oder `'rtl'` zurück.

Ein Name in Links-nach-rechts-Schrift innerhalb eines Satzes in Rechts-nach-links-Schrift kann die
Wörter um ihn herum optisch umstellen. `bidiIsolation: true` umschließt jeden eingesetzten Wert mit
Unicode-Isolationszeichen, um das zu verhindern. Standardmäßig ist es aus, weil diese Zeichen
unsichtbar sind und den exakten Vergleich von Strings stören, was niemandem hilft, solange jede
Locale von links nach rechts geschrieben wird.
