import type { Reroute } from '@sveltejs/kit/hooks';

import { reroute as dialect } from '#lib/i18n.ts';

export const reroute: Reroute = dialect;
