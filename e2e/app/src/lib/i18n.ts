import type { MessageKey, MessageParams } from './i18n-keys.js';

import { createDialect } from 'svelte-dialect/kit';

// Imported by name, the way an installed app does: the e2e run then covers the package's exports.
export const {
	t,
	formatParts,
	loadTranslations,
	getLocale,
	setLocale,
	locales,
	handle,
	reroute,
	localizeHref
} = createDialect<MessageKey, MessageParams>({
	messages: {
		...import.meta.glob('./messages/**/*.json', { eager: true }),
		// each namespace its own chunk, fetched the first time a page asks for it
		...import.meta.glob('./messages-lazy/**/*.json')
	},
	defaultLocale: 'en',
	locales: ['en', 'ru', 'de'],
	routing: true
});
