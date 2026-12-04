---
title: 'API-Referenz: svelte-dialect'
sidebar: API-Referenz
description: Jeder Export von svelte-dialect, svelte-dialect/kit und svelte-dialect/entries, jede Funktion, die createDialect zurückgibt, und jede Option, die es nimmt, mit Signaturen, Standardwerten und Fehlerverhalten.
---

# API-Referenz

## Einstiegspunkte

| Import                   | Wofür                                                                      |
| ------------------------ | -------------------------------------------------------------------------- |
| `svelte-dialect`         | Svelte ohne SvelteKit, dazu die Komponente `Rich` und die Typen für alle   |
| `svelte-dialect/kit`     | SvelteKit-Apps: `createDialect` mit eingebundenem Basispfad und Navigation |
| `svelte-dialect/entries` | `vite.config.ts`: `localizedEntries`, ohne Svelte zu laden                 |
| `svelte-dialect/sv`      | das Add-on für `npx sv add svelte-dialect`; Apps importieren es nicht      |

`svelte-dialect/kit` re-exportiert alles aus `svelte-dialect`, eine Kit-App importiert also nur
daraus. `@sveltejs/kit` ist eine optionale Peer-Dependency, nur für `svelte-dialect/kit` nötig.

## createDialect

```ts
import { createDialect } from 'svelte-dialect';

function createDialect<K extends string = string, P = {}>(options: DialectOptions): Dialect;
```

Erzeugt einen Dialekt aus den [Optionen](#optionen) und gibt die Funktionen unten zurück. Ruf es
einmal auf, auf Modulebene in `src/lib/i18n.ts`, und exportiere, was du brauchst. `K` ist die Union
der bekannten Message-Schlüssel und `P` die Parameter pro Schlüssel, beide von
[`typegen`](./typed-keys.md) erzeugt.

Eine unbekannte Quelle in `strategy` wird mit einer Warnung gemeldet und übersprungen. Im Browser
bestimmt es sofort die Locale und setzt `<html lang>` und `dir`.

## createDialect aus `svelte-dialect/kit`

```ts
import { createDialect } from 'svelte-dialect/kit';
```

Dieselbe Funktion mit zwei Optionen, die aus SvelteKit gefüllt werden: `base` aus `paths.base` und
`currentUrl` aus `page.url` in `$app/state`, damit die Locale der clientseitigen Navigation zwischen
Adressen mit Präfix folgt. Optionen, die du übergibst, haben Vorrang vor beiden.

## Rückgabe von createDialect

### t

```ts
t(key: K | string, params?: Record<string, unknown>): string
```

Formatiert die Message `key` (`namespace:path`) in der aktuellen Locale. Reaktiv: Eine Komponente
oder ein `$derived`, das es aufruft, läuft neu, wenn die Locale wechselt oder ein Namespace geladen
wird. Auf dem Server, innerhalb einer Anfrage, die durch `handle` gegangen ist, nutzt es die Locale
dieser Anfrage.

Gibt den Schlüssel selbst zurück, wenn keine Locale die Message hat oder sie sich nicht kompilieren
lässt; ein fehlender Parameter oder ein Wert, den eine Funktion nicht formatieren kann, erscheint als
`{$name}`. Wirft in keinem Fall, siehe [Fehler](./errors.md#messages). Mit
[`MessageParams`](./typed-keys.md#strikte-parameter) verlangen Schlüssel mit Parametern diese.

### formatParts

```ts
formatParts(key: K | string, params?: Record<string, unknown>): RichPart[]
```

Die Message als Teile statt als ein String: Text und MessageFormat-2-Markup als Teile `open`, `close`
und `standalone`. Gib sie an [`Rich`](#rich). Suche, Fallbacks und Fehlerverhalten wie bei `t()`; ein
fehlender Schlüssel ergibt `[{ type: 'text', value: key }]`.

### formatNumber

```ts
formatNumber(value: number, options?: Intl.NumberFormatOptions): string
```

`Intl.NumberFormat` in der aktuellen Locale. Formatter werden pro Locale und Optionen
zwischengespeichert. Reaktiv und auf dem Server pro Anfrage, wie `t()`.

### formatDate

```ts
formatDate(value: Date | number, options?: Intl.DateTimeFormatOptions): string
```

`Intl.DateTimeFormat` in der aktuellen Locale, zwischengespeichert und reaktiv wie `formatNumber`.

### loadTranslations

```ts
loadTranslations(namespaces: string | string[], options?: { reload?: boolean }): Promise<{ t }>
```

Stellt sicher, dass die Namespaces für die aktuelle Locale geladen sind, und liefert dann `{ t }`,
dasselbe `t` wie oben. Lädt auch die Namespaces von Fallback-Locales, die aus einem Lazy-Glob
kommen. Schon geladene Namespaces lösen sofort auf; parallele Aufrufe teilen sich einen
Loader-Aufruf pro Locale und Namespace. `reload: true` lädt erneut und ersetzt das Geladene.

Scheitert mit dem Fehler des Loaders, wenn ein Namespace der aktuellen Locale nicht lädt, und mit
„no loader configured“, wenn ein Namespace keine Quelle hat. Fehler bei Fallback-Locales geben nur
eine Warnung aus. Siehe [Messages laden](./sources.md).

### getLocale

```ts
getLocale(): string
```

Die aktuelle Locale: auf dem Server innerhalb von `handle` die der Anfrage, sonst die des Clients. Im
Browser reaktiv.

### setLocale

```ts
setLocale(locale: string, options?: { reload?: boolean; persist?: boolean }): void
```

Wechselt die Locale. Im Browser außerdem:

- aktualisiert es `<html lang>` und `dir`;
- speichert es die Locale, außer bei `persist: false`: im Cookie, wenn die Strategie `'cookie'`
  enthält, und über `set` jeder [eigenen Quelle](./strategy.md#eigene-quelle);
- navigiert es mit `routing: true` per vollständigem Seitenaufruf zur aktuellen Seite unter dem neuen
  Präfix, außer bei `reload: false`.

Jedes `t()` rendert neu, und [`onLocaleChange`](#onlocalechange)-Listener werden aufgerufen, wenn
sich die Locale geändert hat. Eine Locale, die weder angeboten noch Standard ist, wird mit einer
Warnung ignoriert, und nichts wird gespeichert.

### onLocaleChange

```ts
onLocaleChange(listener: (locale: string) => void): () => void
```

Ruft `listener` nach jedem Wechsel der aktuellen Locale mit der neuen Locale auf, egal wodurch:
`setLocale`, eine Navigation zu einem anderen Präfix oder `configure`, das die aktuelle Locale
entfernt. Nicht aufgerufen für die beim Start bestimmte Locale und nicht, wenn `setLocale` die schon
aktuelle Locale setzt. Gibt eine Funktion zurück, die den Listener entfernt. Ein Listener, der wirft,
wird protokolliert und hält die anderen nicht auf. Für Code außerhalb der Svelte-Reaktivität;
Komponenten können `getLocale()` lesen.

### negotiate

```ts
negotiate(tags: string | readonly string[]): string | undefined
```

Die angebotene Locale, die am besten zu einem Sprach-Tag, einer Liste von Tags oder einem
`Accept-Language`-Wert passt, oder `undefined`. Exakte Treffer in der ganzen Liste kommen zuerst,
dann verwandte Locales: `de-AT` findet `de-DE`, wenn `de-AT` nicht angeboten wird. `q=0` schließt ein
Tag aus. Derselbe Abgleich wie bei den Quellen `header` und `navigator`, für eine Sprache, die auf
anderem Weg ankommt.

```ts
negotiate(['fr-FR', 'de-AT']); // 'de' when 'de' is offered and 'fr' is not
negotiate('de-CH,de;q=0.9,en;q=0.8'); // the header form
```

### configure

```ts
configure(config: { defaultLocale?: string; locales?: string[] }): void
```

Ersetzt nach `createDialect` die angebotenen Locales, die Standard-Locale oder beides. `locales`
ersetzt die Liste (Duplikate fallen weg); `defaultLocale` muss im Ergebnis stehen; jeder Wert muss
wie ein Sprach-Tag aussehen. Ungültige Eingaben ändern nichts und geben eine Warnung aus. Wird die
aktuelle Locale nicht mehr angeboten, wechselt der Dialekt auf die Standard-Locale. Siehe
[Locales zur Laufzeit](./strategy.md#locales-zur-laufzeit).

### locales

```ts
locales: string[]
```

Die angebotenen Locales: die Option `locales` oder die in `messages` gefundenen Ordner. Ein lebendes
Array, das `configure` an Ort und Stelle ändert, eine beim Import genommene Referenz bleibt also
aktuell.

### getTextDirection

```ts
getTextDirection(locale?: string): 'ltr' | 'rtl'
```

Die Schreibrichtung einer Locale, standardmäßig der aktuellen, aus `Intl`.

### localizeHref

```ts
localizeHref(path: string, locale?: string): string
```

Die Adresse von `path` in `locale` (standardmäßig der aktuellen): kein Präfix für die
Standard-Locale, `/<locale>` vor dem Pfad für die anderen, mit dem Basispfad. Behält Query und Hash
und ersetzt ein Präfix, das der Pfad schon hat. Gibt `path` unverändert zurück ohne `routing` und für
alles, was kein wurzelrelativer Pfad ist: externe und protokollrelative URLs, relative Pfade, `#hash`
und `mailto:`. Siehe [Links](./routing.md#links).

### localizedEntries

```ts
localizedEntries(paths: string[]): ('*' | `/${string}`)[]
```

Die Pfade, jeweils gefolgt von ihrer Adresse in jeder anderen angebotenen Locale, für
`prerender.entries`. Ohne `routing` gibt es die Pfade unverändert zurück. Die eigenständige Version
in [`svelte-dialect/entries`](#localizedentries-aus-svelte-dialectentries) nimmt die Locales als
Argument und lässt sich in `vite.config.ts` importieren.

### handle

```ts
handle: Handle;
```

Der Server-Hook für `src/hooks.server.ts`. Für jede Anfrage:

1. leitet er einen Seitenaufruf mit dem Präfix der Standard-Locale (`/en/about`) mit 308 auf die
   Adresse ohne Präfix weiter;
2. leitet er mit `detectOnBarePath` einen Seitenaufruf ohne Präfix mit 307 auf die Locale des
   Besuchers weiter und aktualisiert das Cookie bei Besuchen mit Präfix;
3. wählt er die Locale der Anfrage über die [Strategie](./strategy.md);
4. rendert er die Seite innerhalb dieser Locale, sodass `t()` und `getLocale()` nur für diese Anfrage
   antworten;
5. ersetzt er `%dialect.lang%` und `%dialect.dir%` in `app.html`;
6. fügt er `Vary: Accept-Language` und `Vary: Cookie` hinzu, wenn diese Quellen in der Strategie
   stehen.

Mit anderen Hooks kombinierst du ihn über `sequence`.

### reroute

```ts
reroute: Reroute;
```

Der universelle Hook für `src/hooks.ts`. Mit `routing: true` gibt er den Pfad ohne Locale-Präfix
zurück (mit Basispfad), sodass SvelteKit `/de/about` auf `src/routes/about` abbildet. Ohne Routing
gibt er den Pfad unverändert zurück.

## Rich

```svelte
<Rich parts={formatParts('home:cta')}>
	{#snippet link(children, options)}<a href="/docs">{@render children()}</a>{/snippet}
</Rich>
```

| Prop              | Typ                                           | Beschreibung                                                        |
| ----------------- | --------------------------------------------- | ------------------------------------------------------------------- |
| `parts`           | `RichPart[]`                                  | Die Ausgabe von `formatParts`.                                      |
| jeder andere Name | `Snippet<[Snippet, Record<string, unknown>]>` | Rendert das Markup dieses Namens: seinen Inhalt und seine Optionen. |

Markup ohne passendes Snippet rendert seinen Inhalt. Ein schließendes Tag ohne Gegenstück fällt weg;
ein nicht geschlossenes reicht bis zum Ende. Text wird maskiert. Siehe [Rich Text](./rich-text.md).

## localizedEntries aus `svelte-dialect/entries`

```ts
import { localizedEntries } from 'svelte-dialect/entries';

localizedEntries(
	paths: string[],
	options: { locales: string[]; defaultLocale: string }
): ('*' | `/${string}`)[]
```

Jeder Pfad, gefolgt vom selben Pfad unter dem Präfix jeder Nicht-Standard-Locale. `'*'` bleibt `'*'`
und fügt die Wurzel jeder Locale hinzu, von der aus der Crawler den Rest findet. Pfade kommen ohne
Basispfad zurück, weil SvelteKit ihn den Prerender-Einträgen selbst voranstellt. Reines TypeScript
ohne Importe, lädt also in `vite.config.ts`.

```ts
localizedEntries(['/', '/about'], { locales: ['en', 'de'], defaultLocale: 'en' });
// ['/', '/de', '/about', '/de/about']
```

## Optionen

### messages

`Record<string, unknown>`, Standard `{}`. Das Ergebnis von `import.meta.glob` über deine
Message-Dateien, oder mehrere zusammen gespreizt. Schlüssel müssen auf `<locale>/<namespace>.json`
enden; alles andere wird übersprungen. Werte sind Module oder einfache Objekte (sofort geladen) oder
Funktionen, die ein Promise darauf liefern (lazy, beim ersten Gebrauch geladen). Die Ordnernamen
ergeben die Standardwerte für `locales`. Siehe [Messages laden](./sources.md).

### defaultLocale

`string`, erforderlich. Die Locale für Adressen ohne Präfix beim Routing, das letzte Glied jeder
Fallback-Kette und die Antwort, wenn keine Quelle eine angebotene Locale nennt.

### locales (Option)

`string[]`, Standard: die in `messages` gefundenen Locales. Die angebotenen Locales. Setze sie, wenn
Messages aus einem `loader` kommen und es keine Ordner gibt, aus denen sie sich lesen ließen.

### routing

`boolean`, Standard `false`. Legt jede Locale außer der Standard-Locale unter ein Pfad-Präfix.
Braucht `reroute` in `src/hooks.ts`. Siehe [Locale in der URL](./routing.md).

### strategy

`(LocaleSource | CustomLocaleSource)[]`, Standard
`['url', 'cookie', 'lang', 'header', 'navigator', 'default']`. Wo der Reihe nach nach der Locale
gesucht wird und wo `setLocale` sie speichert. Siehe [Locale auswählen](./strategy.md).

### cookie

`string | CookieOptions`, Standard `'dialect'`. Der Name des Locale-Cookies oder
`{ name?, maxAge?, domain?, secure? }`. Wird nur verwendet, solange `strategy` `'cookie'` enthält.
Siehe [Das Cookie](./strategy.md#das-cookie).

### loader

`({ locale, namespace }) => Promise<Record<string, unknown>>`. Lädt einen Namespace, den kein Glob
abdeckt. Darf ein Modul mit `default`-Export liefern. Siehe
[Aus deiner eigenen API](./sources.md#aus-deiner-eigenen-api).

### detectOnBarePath

`boolean`, Standard `false`. Leitet mit `routing` einen Seitenaufruf ohne Präfix mit 307 auf die
Locale des Besuchers weiter. Siehe [Bare Pfade umleiten](./routing.md#bare-pfade-umleiten).

### base

`string`, Standard `''`. Der Basispfad einer App in einem Unterverzeichnis. `svelte-dialect/kit`
setzt ihn aus `paths.base`; setze ihn selbst nur außerhalb von SvelteKit. Ein abschließender
Schrägstrich wird entfernt.

### currentUrl

`() => { pathname: string }`. Ein reaktives Lesen der aktuellen URL, durch das die Locale beim
Routing der clientseitigen Navigation folgt. `svelte-dialect/kit` setzt es auf `page.url`; außerhalb
von SvelteKit lass es weg oder gib das Gegenstück deines Routers an.

### bidiIsolation

`boolean`, Standard `false`. Umschließt jeden eingesetzten Wert mit Unicode-Isolationszeichen, damit
Text in der einen Richtung einen Satz in der anderen nicht umstellt. Schalte es ein, wenn du eine
Rechts-nach-links-Locale anbietest. Siehe
[Rechts-nach-links-Sprachen](./messages.md#rechts-nach-links-sprachen).

### functions

`Record<string, DialectFunction>`. MessageFormat-2-Funktionen, die jeder Message hinzugefügt werden;
ein vorhandener Name ersetzt die eingebaute Funktion. Siehe
[Eigene Funktionen](./messages.md#eigene-funktionen).

### onError

`(error: unknown, context: { key: string; locale: string }) => void`. Bekommt jeden Message-Fehler
(eine Message, die sich nicht kompilieren lässt, ein fehlender Parameter, ein Wert, den eine Funktion
nicht formatieren kann) statt der Konsole. Siehe [Fehler](./errors.md#messages).

## Typen

Alle exportiert aus `svelte-dialect` und `svelte-dialect/kit`:

| Typ                  | Form                                                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `DialectOptions`     | Die [Optionen](#optionen) von `createDialect`.                                                                                        |
| `DialectConfig`      | `{ defaultLocale?: string; locales?: string[] }`, das Argument von `configure`.                                                       |
| `LocaleSource`       | `'url' \| 'cookie' \| 'lang' \| 'header' \| 'navigator' \| 'default'`                                                                 |
| `CustomLocaleSource` | `{ get?: () => string \| null \| undefined; set?: (locale: string) => void \| Promise<void> }`                                        |
| `CookieOptions`      | `{ name?: string; maxAge?: number; domain?: string; secure?: boolean }`                                                               |
| `MessageLoader`      | `(params: { locale: string; namespace: string }) => Promise<Record<string, unknown>>`                                                 |
| `DialectFunction`    | Eine MessageFormat-2-Funktion: `(context, options, input) => MessageValue`.                                                           |
| `RichPart`           | `{ type: 'text'; value: string }` oder `{ type: 'open' \| 'close' \| 'standalone'; name: string; options?: Record<string, unknown> }` |
