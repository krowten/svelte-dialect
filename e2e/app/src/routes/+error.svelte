<script lang="ts">
	import { page } from '$app/state';
	import { localizeHref, t } from '#lib/i18n.ts';
</script>

<h1 data-testid="error-title">
	{page.status === 404 ? t('common:error.not_found') : t('common:error.failed')}
</h1>
<p><a href={localizeHref('/')}>{t('common:error.home')}</a></p>
