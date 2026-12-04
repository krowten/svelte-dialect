<script lang="ts">
	import { Rich } from 'svelte-dialect';
	import { formatParts, localizeHref, t } from '#lib/i18n.ts';
</script>

<h1>{t('common:nav.rich')}</h1>

<!-- markup options (`to=|/setup|`) reach the snippet as its second argument -->
<p data-testid="rich-cta">
	<Rich parts={formatParts('pages:rich.cta')}>
		{#snippet link(children, options)}<a href={localizeHref(String(options.to))}>
				{@render children()}
			</a>{/snippet}
	</Rich>
</p>

<p data-testid="rich-nested">
	<Rich parts={formatParts('pages:rich.nested')}>
		{#snippet b(children)}<strong>{@render children()}</strong>{/snippet}
		{#snippet link(children, options)}<a href={localizeHref(String(options.to))}>
				{@render children()}
			</a>{/snippet}
	</Rich>
</p>

<!-- no snippet for this markup at all: its contents must still render -->
<p data-testid="rich-unwired"><Rich parts={formatParts('pages:rich.unwired')} /></p>
