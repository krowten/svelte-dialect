import { defineConfig } from '@playwright/test';

const STATIC_PORT = 4173;
const NODE_PORT = 4174;
const origin = (port: number) => `http://127.0.0.1:${port}`;

/**
 * The fixture in `app/` is built twice and both artifacts are driven by the suite: translations have
 * to work when a server negotiates the locale and when nothing but the browser does. It installs the
 * package by name (see link-package.mjs), so a run also covers the exports map.
 *
 * Servers are never reused: a stale one would silently test the wrong build.
 */
export default defineConfig({
	testDir: 'tests',
	testMatch: '**/*.e2e.ts',
	forbidOnly: !!process.env.CI,
	webServer: [
		{
			// served like GitHub Pages: files only, 404.html for anything else
			command: `bunx vite build && node ../static-server.mjs build ${STATIC_PORT}`,
			cwd: 'app',
			url: origin(STATIC_PORT),
			reuseExistingServer: false,
			timeout: 180_000
		},
		{
			command: `ADAPTER=node VITE_PRERENDER=false bunx vite build && PORT=${NODE_PORT} HOST=127.0.0.1 node build-node/index.js`,
			cwd: 'app',
			url: origin(NODE_PORT),
			reuseExistingServer: false,
			timeout: 180_000
		}
	],
	// Pin the browser language: it is the last resort in locale resolution, so without this the
	// suite would pass or fail depending on the language of the machine running it.
	use: { locale: 'en-US' },
	projects: [
		{
			name: 'static',
			testMatch: /(i18n|fuzz)\.e2e\.ts/,
			use: { baseURL: origin(STATIC_PORT) }
		},
		{
			name: 'ssr',
			testMatch: /(ssr|fuzz)\.e2e\.ts/,
			use: { baseURL: origin(NODE_PORT) }
		}
	]
});
