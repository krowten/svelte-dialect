---
title: Deploying a multilingual SvelteKit app
sidebar: Deployment
description: What changes between a static host such as GitHub Pages and a server, which runtimes keep requests apart, and how caches and CDNs see the locale.
---

# Deployment

The dialect works the same in every deployment, but who picks the locale differs: a server picks
it per request, a static host leaves it to the browser.

## On a server

With `adapter-node`, Bun, Vercel or Netlify functions, or any adapter that runs SvelteKit on a
server, `handle` runs for every request:

- the HTML arrives in the visitor's language, chosen from the URL prefix, the cookie or
  `Accept-Language`;
- `%dialect.lang%` and `%dialect.dir%` in `app.html` are filled in;
- `/en/...` redirects to the bare address when `en` is the default, and
  [`detectOnBarePath`](./routing.md#redirecting-bare-paths) works;
- responses carry `Vary` for the headers the choice depended on, so a CDN keeps the languages
  apart.

Pages you prerender on a server deployment behave as on a static host: see below.

### Runtimes

Each request keeps its own locale through `AsyncLocalStorage` from `node:async_hooks`, which these
runtimes have:

- Node.js and Bun;
- Deno;
- Cloudflare Workers and Pages with the `nodejs_compat` compatibility flag.

Without it, the dialect falls back to one locale slot shared by the whole process and prints a
warning at the first request: under concurrent requests, one visitor's render can then see
another's language. Enable the runtime's Node compatibility if it has one.

## On a static host

With `adapter-static`, for GitHub Pages, Netlify or Cloudflare Pages without functions, every page
is rendered at build time, in each language its address names:

- `/about` is rendered in the default locale, `/de/about` in German. List the prefixed addresses
  with [`localizedEntries`](./routing.md#prerendering-every-language), or the crawler never finds
  them.
- There is no request to read a cookie or `Accept-Language` from. When a visitor opens a bare
  address, the browser loads the default-locale page and then switches to the locale the cookie or
  the browser language names. With the locale in the URL, that only happens on bare addresses;
  prefixed ones arrive in their language.
- There is no `handle`: no redirect from `/en/...`, no `detectOnBarePath`, no `Vary`.
- Set `fallback: '404.html'` on the adapter so unknown addresses get your error page.

### GitHub Pages

A project site lives under `/<repository>/`, so set the base path; the dialect reads it:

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

Every page also needs `export const prerender = true`, usually once in `src/routes/+layout.ts`.

## Caches and CDNs

A server response depends on the cookie and on `Accept-Language` when those are in the
[strategy](./strategy.md#the-lookup-order), and says so with `Vary`. Caches that ignore `Vary` on
`Cookie`, which many CDNs do, would mix languages on bare addresses. Two ways out:

- cache only prefixed addresses, which carry the language in the URL, and leave bare ones
  uncached;
- or turn on [`detectOnBarePath`](./routing.md#redirecting-bare-paths), so a bare address
  answers a short redirect that a cache should not store, and every page is served from an
  address with its language in it.
