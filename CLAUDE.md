# svelte-dialect

Svelte 5 i18n library on MessageFormat 2, with its documentation and an end-to-end test app. Setup,
checks and pull-request conventions:

@CONTRIBUTING.md

## Layout

- `src/lib` is the package; `svelte-package` builds it into `dist/`. Public entry points:
  `index.ts` (core, plain Svelte), `kit.ts` (SvelteKit integration), `entries.ts` (prerender
  entries), `cli/` (the `svelte-dialect` binary: `typegen`, `check`, `migrate`).
- `docs/<locale>/` is the documentation, built by svelte-edda (`svelte-edda.config.ts`): `en` is
  the original, `ru` and `de` translations with the same file names. A change to user-facing
  behaviour updates all three. `svelte-edda guide` prints the engine's writing conventions;
  `bun run docs:check` validates links and anchors.
- `e2e/app` is a small SvelteKit app that imports the package by name (symlinked by
  `e2e/link-package.mjs`, so it tests `dist/` and the exports map). `e2e/tests` drive two builds of
  it: static (prerendered, served like GitHub Pages by `e2e/static-server.mjs`) and adapter-node
  (server-side locale negotiation). `bun run check:e2e` typechecks it against the shipped types.

## Tests

- Unit tests are split by file name: `*.svelte.spec.ts` run in Chromium (Vitest browser mode),
  other `*.spec.ts` run in Node. `types.test-d.ts` is checked by `bun run check`.
- `bun run test:e2e` packages the library and builds the e2e app twice, so it is slow; use
  `bun run test:unit -- --run` while iterating.

## Svelte tooling

`.claude/settings.json` enables the official `svelte` plugin: the Svelte MCP server (docs and
`svelte-autofixer`), Svelte skills and the language server. Run `svelte-autofixer` on any
`.svelte` or `.svelte.ts` file you change.
