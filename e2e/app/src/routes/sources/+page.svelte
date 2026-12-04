<script lang="ts">
	import type { PageProps } from './$types';

	import { loadTranslations, locales, t } from '#lib/i18n.ts';

	const { data }: PageProps = $props();

	// the other pattern: awaited in the component itself, which takes experimental.async
	const dashboard = await loadTranslations('dashboard');
</script>

<h1>{t('common:nav.sources')}</h1>

<p data-testid="load-title">{data.t('billing:title')}</p>
<p>{data.t('billing:intro')}</p>

<p data-testid="component-title">{dashboard.t('dashboard:title')}</p>
<p>{dashboard.t('dashboard:intro')}</p>
<p data-testid="component-stats">{dashboard.t('dashboard:stats', { count: locales.length })}</p>
