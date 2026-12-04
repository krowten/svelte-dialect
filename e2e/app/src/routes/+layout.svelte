<script lang="ts">
	import { page } from '$app/state';
	import { getLocale, locales, localizeHref, setLocale, t } from '#lib/i18n.ts';
	import { NAV } from '#lib/nav.ts';

	const { children } = $props();

	// the route id, free of the locale prefix on the server and the client alike
	const current = $derived(NAV.findIndex((item) => item.path === page.route.id));
	const prev = $derived(current > 0 ? NAV[current - 1] : undefined);
	const next = $derived(current === -1 ? NAV[0] : NAV[current + 1]);
	const label = $derived(
		page.route.id === '/' ? t('common:nav.home') : current === -1 ? '' : t(NAV[current].label)
	);
</script>

<svelte:head>
	{#if label}<title>{label} · {t('common:site')}</title>{/if}
</svelte:head>

<header>
	<a href={localizeHref('/')}>{t('common:site')}</a>
	<label>
		{t('common:nav.language')}
		<select
			data-testid="locale-switcher"
			value={getLocale()}
			onchange={(event) => setLocale(event.currentTarget.value)}
		>
			{#each locales as locale (locale)}
				<option value={locale}>{locale}</option>
			{/each}
		</select>
	</label>
</header>

<aside>
	<nav aria-label={t('common:nav.sections')}>
		{#each NAV as item (item.path)}
			<a
				href={localizeHref(item.path)}
				aria-current={page.route.id === item.path ? 'page' : undefined}
			>
				{t(item.label)}
			</a>
		{/each}
	</nav>
</aside>

<main>
	{@render children()}
</main>

<nav aria-label={t('common:nav.pager')}>
	{#if prev}<a href={localizeHref(prev.path)}>{t('common:nav.previous')}: {t(prev.label)}</a>{/if}
	{#if next}<a href={localizeHref(next.path)}>{t('common:nav.next')}: {t(next.label)}</a>{/if}
</nav>
