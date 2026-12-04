---
title: 'Locale-Erkennung in SvelteKit: URL, Cookie, Header'
sidebar: Locale auswählen
description: Die Locale kommt aus dem URL-Präfix, einem Cookie, Accept-Language, der Browsersprache oder einer eigenen Quelle, in einer Reihenfolge, die du ändern kannst, und jede Server-Anfrage behält ihre eigene.
---

# Locale auswählen

## Suchreihenfolge

Die Locale wird gefunden, indem eine Liste von Quellen durchlaufen wird; die erste, die eine von dir
angebotene Locale nennt, gewinnt. Die Standardliste:

```ts
strategy: ['url', 'cookie', 'lang', 'header', 'navigator', 'default'];
```

| Quelle      | Wo sie sucht                               | Wo sie läuft | Hinweise                                                        |
| ----------- | ------------------------------------------ | ------------ | --------------------------------------------------------------- |
| `url`       | das Pfad-Präfix, `/de/about`               | beide        | nur mit `routing: true`                                         |
| `cookie`    | das Locale-Cookie, standardmäßig `dialect` | beide        | auch dort speichert `setLocale` die Wahl                        |
| `lang`      | `<html lang>` der geladenen Seite          | Browser      | wird ignoriert, wenn es `defaultLocale` entspricht, siehe unten |
| `header`    | `Accept-Language`                          | Server       | der beste Treffer, auch `de-AT` → `de`, mit Beachtung von `q=`  |
| `navigator` | `navigator.languages`                      | Browser      | derselbe Abgleich wie bei `header`                              |
| `default`   | `defaultLocale`                            | beide        | trifft immer, Quellen danach werden nie gefragt                 |

Quellen, die auf der aktuellen Seite nicht laufen können, werden übersprungen, eine Liste dient also
Server und Browser. Eine Quelle, die eine nicht angebotene Locale nennt, etwa ein Cookie mit `ja`,
wird ignoriert, und die nächste wird gefragt.

`lang` gibt es für die Hydration: Der Server hat schon entschieden, und `<html lang>` ist, wo er die
Antwort hingeschrieben hat. Es wird ignoriert, wenn es `defaultLocale` entspricht, weil eine
vorgerenderte Seite immer die Standard-Locale nennt, dieser Wert also nichts über den Besucher
aussagt.

## Die Reihenfolge ändern

Kürze oder ordne die Liste um. Nie anhand des Browsers raten, nur Cookie oder Standard:

```ts
createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	strategy: ['cookie', 'default']
});
```

Ein falsch geschriebener Quellenname wird mit einer Warnung gemeldet und übersprungen.

## Eigene Quelle

Neben den eingebauten Namen kann ein Eintrag ein Objekt mit `get`, `set` oder beidem sein:

```ts
const saved = {
	get: () => localStorage.getItem('locale'),
	set: (locale: string) => localStorage.setItem('locale', locale)
};

createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	strategy: [saved, 'navigator', 'default']
});
```

- `get` wird an seiner Stelle gefragt, während die Locale bestimmt wird: beim Start und nach einer
  Navigation über die URL, nicht bei jedem `getLocale()`. Es liefert eine Locale oder eine
  Sprachliste, die wie `Accept-Language` abgeglichen wird, oder nichts, dann ist die nächste Quelle
  dran. Es muss synchron sein.
- `set` wird bei jedem `setLocale` aufgerufen, egal an welcher Stelle die Quelle steht. Es darf ein
  Promise zurückgeben. Ein `set`, das wirft oder scheitert, wird protokolliert und hält weder den
  Wechsel noch die anderen Quellen auf.
- Eigene Quellen laufen nur im Browser: Auf dem Server sehen sie die Anfrage nicht.

Der Typ heißt `CustomLocaleSource`. Eine Einstellung, die asynchron ankommt, etwa die
Einstellungsdatei einer Desktop-App, liest du stattdessen vor dem ersten Rendern; wie, zeigt
[Desktop-Apps](./desktop.md).

## Das Cookie

Das Cookie wird nur gelesen und geschrieben, solange die Liste `'cookie'` enthält. Lass es weg, und
nichts fasst Cookies an, weder auf dem Server noch im Browser. Seine Form legt die Option `cookie`
fest:

```ts
createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	cookie: { name: 'lang', maxAge: 60 * 60 * 24 * 30, domain: 'example.com', secure: true }
});
```

| Feld     | Standard              | Hinweise                                               |
| -------- | --------------------- | ------------------------------------------------------ |
| `name`   | `'dialect'`           | `cookie: 'lang'` ist die Kurzform nur für den Namen    |
| `maxAge` | 400 Tage, in Sekunden | länger hält Chrome kein Cookie                         |
| `domain` | der aktuelle Host     | setze es, um die Wahl über Subdomains hinweg zu teilen |
| `secure` | `false`               | nur über HTTPS senden                                  |

Das Cookie hat immer `path=/` und `SameSite=Lax` und ist für Skripte lesbar, weil auch die
Browserseite es liest. Es enthält einen Locale-Code und sonst nichts.

## Caching

Ist `header` in der Liste, tragen Antworten `Vary: Accept-Language`, ist `cookie` darin,
`Vary: Cookie`. Ein gemeinsamer Cache oder ein CDN liefert dann nie die Sprache eines Besuchers an
einen anderen aus. Ein `Vary`-Header, den dein eigener Endpunkt gesetzt hat, bleibt erhalten und wird
ergänzt.

## Eine Locale pro Anfrage

Auf dem Server führt `handle` jede Anfrage in einem eigenen `AsyncLocalStorage`-Kontext aus. `t()`,
`getLocale()`, `formatNumber()` und `localizeHref()` sehen überall in dieser Anfrage, in
load-Funktionen, Komponenten, Form-Actions und Hooks nach `handle`, die Locale genau dieser Anfrage,
auch während parallel Anfragen in anderen Sprachen laufen.

Das braucht `node:async_hooks`, das Node, Bun und Deno haben, ebenso Cloudflare Workers mit dem Flag
`nodejs_compat`. Wo es fehlt, greift der Dialekt auf einen gemeinsamen Slot zurück und gibt eine
Warnung aus: Parallele Anfragen können dann die Sprache der anderen sehen. Siehe
[Deployment](./deploy.md).

## Locales zur Laufzeit

`createDialect` läuft beim Import des Moduls, bevor eine Einstellungstabelle oder ein beim Start
gelesener Wert erreichbar ist. `configure` ersetzt danach die angebotenen Locales und die
Standard-Locale, und alles, was sie liest, folgt: Locale-Erkennung, `setLocale`, `reroute`,
`localizeHref`, `localizedEntries` und `%dialect.lang%`.

Ruf es auf dem Server vor der ersten Anfrage auf und im Browser beim Start mit denselben Werten, die
über Seitendaten geliefert werden:

```ts
// src/hooks.server.ts
import { configure, handle as dialect } from '#lib/i18n.ts';
import { loadLocaleSettings } from '#lib/server/settings.ts';

// top-level await: runs once, before the first request
const settings = await loadLocaleSettings();
configure({ defaultLocale: settings.defaultLocale, locales: settings.locales });

export const handle = dialect;
```

```ts
// src/routes/+layout.server.ts
import { loadLocaleSettings } from '#lib/server/settings.ts';

export const load = async () => ({ i18n: await loadLocaleSettings() });
```

```ts
// src/routes/+layout.ts
import type { LayoutLoad } from './$types';

import { configure } from '#lib/i18n.ts';

export const load: LayoutLoad = ({ data }) => {
	configure(data.i18n);
	return data;
};
```

Regeln:

- `locales` ersetzt die Liste, es wird nicht mit der alten zusammengeführt. Duplikate fallen weg.
- `defaultLocale` muss in der resultierenden Liste stehen.
- Jeder Wert muss wie ein Sprach-Tag aussehen (`en`, `de-AT`, `zh-Hant`, `es-419`).
- Ein Aufruf, der eine Regel verletzt, ändert nichts und gibt eine Warnung aus, damit ein Tippfehler
  in einer Einstellungstabelle die Seite nicht lahmlegt.
- Wird die aktuelle Locale nicht mehr angeboten, wechselt der Dialekt auf die Standard-Locale.

`reroute` läuft synchron vor jeder load-Funktion und kann daher nicht auf `configure` warten. Ein
Präfix, das `configure` entfernt, ist gar keine Route mehr und antwortet mit 404.
