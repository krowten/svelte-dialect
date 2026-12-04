<script lang="ts">
	import { page } from '$app/state';
	import { locales, localizeHref, t } from '#lib/i18n.ts';
</script>

<h1>{t('common:nav.routing')}</h1>
<p>{t('pages:routing.try')}</p>
<!-- no data-sveltekit-reload: the client router has to switch the locale on its own -->
{#each locales as locale (locale)}
	<a href={localizeHref(page.url.pathname, locale)} data-testid="routing-try-link-{locale}">
		{locale}
	</a>
{/each}
