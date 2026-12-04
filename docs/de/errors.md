---
title: 'Fehler und Warnungen von svelte-dialect: was sie bedeuten und was zu tun ist'
sidebar: Fehler
description: Jede Warnung und jeder Fehler, den svelte-dialect ausgibt oder wirft, wann er auftritt, was die Seite zeigt und wie du ihn behebst oder behandelst.
---

# Fehler und Warnungen

Rendern wirft nie: Ein Übersetzungsproblem zeigt sich auf der Seite als Schlüssel oder Fallback und
als Warnung in der Konsole. Nur das Laden eines Namespace kann scheitern, weil jemand darauf wartet.
Jede Meldung beginnt mit `svelte-dialect:`, außer den Formatierungswarnungen, die MessageFormat
selbst ausgibt.

## Messages

| Was passiert                                                       | Auf der Seite | Gemeldet                                     |
| ------------------------------------------------------------------ | ------------- | -------------------------------------------- |
| Keine Locale hat den Schlüssel                                     | der Schlüssel | nicht; `svelte-dialect check` findet ihn     |
| Die Message lässt sich nicht kompilieren                           | der Schlüssel | `invalid message "<key>" (<locale>)`, einmal |
| Ein Parameter fehlt                                                | `{$name}`     | von MessageFormat, bei jedem Rendern         |
| Eine Funktion ist unbekannt oder kann ihren Wert nicht formatieren | `{$name}`     | von MessageFormat, bei jedem Rendern         |

### Fehlender Schlüssel

`t('home:titel')` gibt `'home:titel'` zurück, wenn weder die aktuelle Locale noch ihre verwandten
Locales noch `defaultLocale` ihn haben. Protokolliert wird nichts, weil Schlüssel erlaubt sind, die
es nur zur Laufzeit gibt. Lass [`svelte-dialect check`](./cli.md#check) in der CI laufen, um
Schlüssel zu finden, die in einer Locale fehlen, und erzeuge
[typisierte Schlüssel](./typed-keys.md) für die Autovervollständigung.

### `invalid message "home:title" (de)`

Der Quelltext der Message ist kein gültiges MessageFormat 2, etwa eine offene `{` oder ein `.match`
ohne die Variante `*`. Stattdessen erscheint der Schlüssel, und die Warnung kommt einmal pro Message
und Locale. Das Fehlerobjekt danach sagt, was der Parser gefunden hat. Korrigiere die Message; um
i18next- oder ICU-Syntax umzuwandeln, nimm [`svelte-dialect migrate`](./migrate.md).

### Fehlende Parameter, unbekannte Funktionen, nicht formatierbare Werte

Eine Message, die `{$name}` braucht und ohne `name` aufgerufen wird, eine Funktion, die nicht
registriert ist (`{$name :upper}` ohne [`functions`](./messages.md#eigene-funktionen)), oder
`{$count :number}` mit `'many'` rendern den Platzhalter als `{$name}`, und MessageFormat meldet es
(in Node als Prozesswarnung wie `Variable not available: $name`).
[Strikte Parameter](./typed-keys.md#strikte-parameter) machen den ersten Fall zum Typfehler.

### Selbst behandeln

`onError` bekommt alles oben außer fehlenden Schlüsseln, statt der Konsole:

```ts
createDialect({
	messages: import.meta.glob('./messages/**/*.json', { eager: true }),
	defaultLocale: 'en',
	onError: (error, { key, locale }) => {
		reportToSentry(error, { tags: { key, locale } });
	}
});
```

## Laden

| Meldung                                                                           | Art       | Wann                                                                                 |
| --------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------ |
| `no loader configured, cannot load "<ns>"`                                        | scheitert | `loadTranslations` für einen Namespace ohne gebündelte Datei, Lazy-Datei oder Loader |
| `loading "<ns>" for "<locale>" must resolve to an object of messages, got <type>` | scheitert | der Loader lieferte `null`, ein Array oder einen primitiven Wert                     |
| der Fehler des Loaders selbst                                                     | scheitert | der Loader warf oder scheiterte für die aktuelle Locale                              |
| `failed to load "<ns>" for "<locale>"`                                            | warnt     | eine Fallback-Locale oder ein Neuladen nach einem Locale-Wechsel schlug fehl         |

Ein gescheitertes `loadTranslations` in einer load-Funktion lässt SvelteKit die Fehlerseite rendern;
in einer Komponente, die es mit `experimental.async` erwartet, fängt es die nächste
`<svelte:boundary>` ab. Um statt zu scheitern Schlüssel zu rendern, fang den Fehler im Loader ab und
gib `{}` zurück:

```ts
loader: async ({ locale, namespace }) => {
	try {
		const response = await fetch(`https://cms.example.com/i18n/${locale}/${namespace}.json`);
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		return await response.json();
	} catch (error) {
		reportToSentry(error);
		return {};
	}
};
```

Ein gescheiterter Namespace wird nicht zwischengespeichert: Das nächste `loadTranslations` versucht
es erneut.

## Locale

| Meldung                                                | Wann                                                | Was passiert                                      |
| ------------------------------------------------------ | --------------------------------------------------- | ------------------------------------------------- |
| `unknown locale "<locale>", keeping "<current>"`       | `setLocale` mit einer nicht angebotenen Locale      | nichts ändert sich, nichts wird gespeichert       |
| `unknown strategy source "<name>", it will be ignored` | ein falsch geschriebener Name in `strategy`         | der Eintrag wird übersprungen                     |
| `ignoring configure(), <reason>`                       | `configure` mit ungültiger Eingabe                  | nichts ändert sich                                |
| `a strategy source failed to store "<locale>"`         | das `set` einer eigenen Quelle warf oder scheiterte | der Wechsel und die anderen Quellen laufen weiter |
| `an onLocaleChange listener threw`                     | ein Listener warf                                   | die anderen Listener laufen trotzdem              |

Die Gründe, die `configure` nennt:

- `locales must be an array of locale tags`: kein Array, oder ein Eintrag, der kein Tag wie `en` oder
  `de-AT` ist;
- `defaultLocale must be a locale tag`;
- `defaultLocale "<x>" is not one of [<list>]`: die Standard-Locale fehlt in der neuen Liste.

## Server

### `node:async_hooks is unavailable, so concurrent requests share one locale slot…`

Erscheint bei der ersten Anfrage auf einer Runtime ohne `AsyncLocalStorage`. Das Rendern geht
weiter, aber zwei gleichzeitig gerenderte Anfragen können die Locale der jeweils anderen sehen.
Schalte die Node-Kompatibilität der Runtime ein (bei Cloudflare das Flag `nodejs_compat`), siehe
[Deployment](./deploy.md#runtimes).

### Statuscodes von `handle`

| Status | Wann                                                                                                                      |
| ------ | ------------------------------------------------------------------------------------------------------------------------- |
| 308    | ein Seitenaufruf mit dem Präfix der Standard-Locale, `/en/about` → `/about`                                               |
| 307    | mit `detectOnBarePath` ein Seitenaufruf ohne Präfix, dessen Besucher eine andere Locale bevorzugt                         |
| 404    | ein Präfix, das keine angebotene Locale ist, ist einfach ein unbekannter Pfad, ebenso eines, das `configure` entfernt hat |

## CLI

Die Befehle enden bei einem Problem mit 1 und schreiben eine Zeile nach stderr; die Exit-Codes jedes
Befehls stehen in der [CLI-Referenz](./cli.md).
