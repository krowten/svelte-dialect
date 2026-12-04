<script lang="ts">
	import { t } from '#lib/i18n.ts';

	const due = new Date(Date.UTC(2026, 8, 30));
</script>

<h1>{t('common:nav.messages')}</h1>
<p data-testid="plural-demo">
	{t('pages:messages.demo_items', { count: 1 })} · {t('pages:messages.demo_items', { count: 3 })} ·
	{t('pages:messages.demo_items', { count: 5 })}
</p>
<p data-testid="numbers-demo">
	{t('pages:messages.demo_price', { amount: 1234.5 })} · {t('pages:messages.demo_due', {
		when: due
	})}
</p>
