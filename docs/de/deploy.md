---
title: Eine mehrsprachige SvelteKit-App deployen
sidebar: Deployment
description: Was sich zwischen einem statischen Host wie GitHub Pages und einem Server ändert, welche Runtimes Anfragen auseinanderhalten und wie Caches und CDNs die Locale sehen.
---

# Deployment

Der Dialekt funktioniert in jedem Deployment gleich, aber wer die Locale wählt, ist verschieden: Ein
Server wählt sie pro Anfrage, ein statischer Host überlässt das dem Browser.

## Auf einem Server

Mit `adapter-node`, Bun, Vercel- oder Netlify-Funktionen oder jedem Adapter, der SvelteKit auf einem
Server ausführt, läuft `handle` für jede Anfrage:

- Das HTML kommt in der Sprache des Besuchers an, gewählt aus URL-Präfix, Cookie oder
  `Accept-Language`;
- `%dialect.lang%` und `%dialect.dir%` in `app.html` werden ausgefüllt;
- `/en/...` leitet auf die Adresse ohne Präfix weiter, wenn `en` die Standard-Locale ist, und
  [`detectOnBarePath`](./routing.md#bare-pfade-umleiten) funktioniert;
- Antworten tragen `Vary` für die Header, von denen die Wahl abhing, sodass ein CDN die Sprachen
  auseinanderhält.

Seiten, die du in einem Server-Deployment vorrenderst, verhalten sich wie auf einem statischen Host:
siehe unten.

### Runtimes

Jede Anfrage behält ihre eigene Locale über `AsyncLocalStorage` aus `node:async_hooks`, das diese
Runtimes haben:

- Node.js und Bun;
- Deno;
- Cloudflare Workers und Pages mit dem Kompatibilitäts-Flag `nodejs_compat`.

Ohne das greift der Dialekt auf einen Locale-Slot für den ganzen Prozess zurück und gibt bei der
ersten Anfrage eine Warnung aus: Unter parallelen Anfragen kann das Rendering eines Besuchers dann die
Sprache eines anderen sehen. Schalte die Node-Kompatibilität der Runtime ein, wenn sie eine hat.

## Auf einem statischen Host

Mit `adapter-static`, für GitHub Pages, Netlify oder Cloudflare Pages ohne Funktionen, wird jede
Seite beim Build gerendert, in der Sprache, die ihre Adresse nennt:

- `/about` wird in der Standard-Locale gerendert, `/de/about` auf Deutsch. Liste die Adressen mit
  Präfix mit [`localizedEntries`](./routing.md#alle-sprachen-vorrendern) auf, sonst findet der
  Crawler sie nie.
- Es gibt keine Anfrage, aus der sich Cookie oder `Accept-Language` lesen ließen. Öffnet ein Besucher
  eine Adresse ohne Präfix, lädt der Browser die Seite in der Standard-Locale und wechselt dann in die
  Locale, die Cookie oder Browsersprache nennen. Mit der Locale in der URL passiert das nur auf
  Adressen ohne Präfix; Adressen mit Präfix kommen in ihrer Sprache an.
- Es gibt kein `handle`: keine Weiterleitung von `/en/...`, kein `detectOnBarePath`, kein `Vary`.
- Setze `fallback: '404.html'` am Adapter, damit unbekannte Adressen deine Fehlerseite bekommen.

### GitHub Pages

Eine Projektseite liegt unter `/<repository>/`, setze also den Basispfad; der Dialekt liest ihn:

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { localizedEntries } from 'svelte-dialect/entries';

// set by the workflow below; empty for local builds
const { BASE_PATH = '' } = process.env;

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: adapter({ fallback: '404.html' }),
			paths: { base: BASE_PATH as '' | `/${string}` },
			prerender: {
				entries: localizedEntries(['*'], { locales: ['en', 'de'], defaultLocale: 'en' })
			}
		})
	]
});
```

```yaml
# .github/workflows/pages.yml (the build step)
- run: npm run build
  env:
    BASE_PATH: /${{ github.event.repository.name }}
```

Jede Seite braucht außerdem `export const prerender = true`, meist einmal in
`src/routes/+layout.ts`.

## Caches und CDNs

Eine Server-Antwort hängt vom Cookie und von `Accept-Language` ab, wenn diese in der
[Strategie](./strategy.md#suchreihenfolge) stehen, und sagt das mit `Vary`. Caches, die `Vary` auf
`Cookie` ignorieren, was viele CDNs tun, würden auf Adressen ohne Präfix die Sprachen vermischen.
Zwei Auswege:

- nur Adressen mit Präfix cachen, die ihre Sprache in der URL tragen, und Adressen ohne Präfix nicht
  cachen;
- oder [`detectOnBarePath`](./routing.md#bare-pfade-umleiten) einschalten, sodass eine Adresse ohne
  Präfix mit einer kurzen Weiterleitung antwortet, die ein Cache nicht speichern sollte, und jede
  Seite von einer Adresse mit ihrer Sprache darin ausgeliefert wird.
