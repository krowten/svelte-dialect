import { defineConfig } from 'svelte-edda';

// Set in the Pages workflow from a repository variable; empty locally, which leaves the tag out.
const { GOOGLE_SITE_VERIFICATION = '' } = process.env;

const REPOSITORY = 'https://github.com/krowten/svelte-dialect';

export default defineConfig({
	title: 'svelte-dialect',
	description:
		'Small i18n library for Svelte 5 and SvelteKit 3 built on MessageFormat 2 (MF2). The locale is a rune, not a store. It types message keys with a codegen CLI, negotiates the locale on the server, can put it in the URL (/de/about), loads translation namespaces on demand, and renders markup inside translations through Svelte snippets.',
	// `dist/` is the package build
	outDir: 'dist-docs',
	base: '/svelte-dialect/',
	site: 'https://krowten.github.io',
	repository: REPOSITORY,
	locales: {
		en: { label: 'English' },
		ru: { label: 'Русский' },
		de: { label: 'Deutsch' }
	},
	nav: [
		{ text: { en: 'Guide', ru: 'Руководство', de: 'Anleitung' }, link: 'setup.md' },
		{ text: { en: 'API', ru: 'API', de: 'API' }, link: 'api.md' },
		{
			text: { en: 'Changelog', ru: 'Изменения', de: 'Änderungen' },
			link: `${REPOSITORY}/blob/main/CHANGELOG.md`
		}
	],
	sidebar: [
		{
			text: { en: 'Get started', ru: 'Начало', de: 'Erste Schritte' },
			items: ['setup.md', 'messages.md']
		},
		{
			text: { en: 'Guides', ru: 'Руководства', de: 'Anleitungen' },
			items: [
				'sources.md',
				'routing.md',
				'strategy.md',
				'rich-text.md',
				'recipes.md',
				'desktop.md',
				'testing.md',
				'deploy.md',
				'migrate.md'
			]
		},
		{
			text: { en: 'Reference', ru: 'Справка', de: 'Referenz' },
			items: ['typed-keys.md', 'api.md', 'errors.md', 'cli.md', 'compare.md']
		}
	],
	head: (page) => [
		GOOGLE_SITE_VERIFICATION
			? `<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />`
			: '',
		page.slug === ''
			? `<script type="application/ld+json">${JSON.stringify({
					'@context': 'https://schema.org',
					'@type': 'SoftwareSourceCode',
					name: 'svelte-dialect',
					description: 'i18n for Svelte 5 and SvelteKit on MessageFormat 2.',
					codeRepository: REPOSITORY,
					programmingLanguage: 'TypeScript',
					runtimePlatform: 'Svelte 5, SvelteKit',
					license: 'https://opensource.org/licenses/MIT'
				})}</script>`
			: ''
	]
});
