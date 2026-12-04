import type { PageLoad } from './$types';

import { loadTranslations } from '#lib/i18n.ts';

// A universal load may return functions, so `t` travels to the page as data: the pattern for an app
// without experimental.async.
export const load: PageLoad = async () => await loadTranslations('billing');
