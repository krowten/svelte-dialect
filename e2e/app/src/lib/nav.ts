/** The sidebar, in order: each page with the message key of its label. */
export const NAV = [
	{ path: '/setup', label: 'common:nav.setup' },
	{ path: '/routing', label: 'common:nav.routing' },
	{ path: '/sources', label: 'common:nav.sources' },
	{ path: '/messages', label: 'common:nav.messages' },
	{ path: '/rich-text', label: 'common:nav.rich' }
] as const;

export const PAGES = NAV.map((item) => item.path);
