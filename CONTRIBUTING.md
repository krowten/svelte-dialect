# Contributing

Thanks for taking the time. Bug reports, docs fixes and translations of the documentation are all
welcome.

## Before you start

For anything bigger than a small fix, open an issue first so we can agree on the approach — it
saves you from writing code that ends up not fitting the library.

## Setup

The repository holds the library (`src/lib`), its documentation (`docs/`, built with
[svelte-edda](https://www.npmjs.com/package/svelte-edda)) and the app the end-to-end tests drive
(`e2e/app`). It uses [bun](https://bun.sh) and Node 22.17 or newer; the docs site needs Node 22.18
or newer.

```sh
bun install
bun run docs:dev   # the documentation site, reloading as you edit docs/
```

## Checks

Run these before opening a pull request; CI runs the same:

```sh
bun run lint       # prettier + eslint
bun run check      # svelte-check on the library
bun run check:e2e  # svelte-check on the e2e app, against the packaged types
bun run check:i18n # every t('…') key in the e2e app exists in every locale
bun run docs:check # broken links and anchors in docs/
bun run test       # unit tests (node + browser) and the Playwright suite
```

If you change the e2e app's messages, regenerate its key types with `bun run typegen` and commit
the result.

## Documentation

Pages are Markdown in `docs/<locale>/`, one folder per language with the same file names: `en` is
the original, `ru` and `de` are translations. A change to English should reach the translations in
the same pull request; if you can't translate it, say so and leave the page for a follow-up, and
the site shows the English page there with a notice. The sidebar and header links are in
`svelte-edda.config.ts`. Run `bunx svelte-edda guide` for the writing conventions the engine
supports (alerts, steps, cards, tabs).

## Pull requests

- One topic per pull request, with a test when the change fixes a bug.
- Add a line to `CHANGELOG.md` for anything a user of the package would notice.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/)
  (`fix: …`, `feat: …`, `docs: …`).
