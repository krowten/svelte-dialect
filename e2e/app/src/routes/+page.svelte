<script lang="ts">
	import { Rich } from 'svelte-dialect';
	import { formatParts, localizeHref, t } from '#lib/i18n.ts';

	let name = $state('Svelte');
	let count = $state(0);
</script>

<h1>svelte-dialect</h1>
<p data-testid="tagline">{t('home:tagline')}</p>

<!-- MF2 markup rendered through snippets: the link and the emphasis live in the translation -->
<p data-testid="rich">
	<Rich parts={formatParts('home:rich')}>
		{#snippet mf2(children)}<em>
				<a href="https://messageformat.unicode.org/" target="_blank" rel="noopener noreferrer">
					{@render children()}<span class="sr-only"> {t('common:new_tab')}</span>
				</a>
			</em>{/snippet}
		{#snippet link(children)}<a href={localizeHref('/rich-text')}>{@render children()}</a>{/snippet}
	</Rich>
</p>

<label>{t('home:name_label')} <input bind:value={name} /></label>
<p data-testid="greeting">{t('home:greeting', { name })}</p>

<button data-testid="counter-button" onclick={() => count++}>{t('home:click')}</button>
<p data-testid="counter">{t('home:counter', { count })}</p>
