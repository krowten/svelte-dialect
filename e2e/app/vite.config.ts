import { defineConfig } from 'vite';
import adapterNode from '@sveltejs/adapter-node';
import adapterStatic from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { localizedEntries } from 'svelte-dialect/entries';
import { PAGES } from './src/lib/nav.ts';

// The same app is built twice: prerendered for a static host, where only the browser can pick the
// locale, and with adapter-node and no prerendering, so every request reaches `handle`. Each build
// gets its own outDir, so the two can run side by side without overwriting each other.
const node = process.env.ADAPTER === 'node';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
				// /sources awaits loadTranslations straight in its script, the way an app with the flag
				// would; navigating onto it guards the stale-layout workaround in loadTranslations
				experimental: { async: true }
			},
			outDir: node ? '.svelte-kit-node' : '.svelte-kit',
			adapter: node ? adapterNode({ out: 'build-node' }) : adapterStatic({ fallback: '404.html' }),
			// nothing links to /ru/... from outside, so the crawler needs every address seeded
			prerender: {
				entries: localizedEntries(['/', ...PAGES], {
					locales: ['en', 'ru', 'de'],
					defaultLocale: 'en'
				})
			}
		})
	]
});
