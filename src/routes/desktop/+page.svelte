<script lang="ts">
	import type { PageProps } from './$types.js';

	import CodeBlock from '../CodeBlock.svelte';
	import Heading from '../Heading.svelte';
	import Toc from '../Toc.svelte';
	import { t } from '#lib/i18n.js';

	const { data }: PageProps = $props();
</script>

<h1 class="text-3xl font-bold tracking-tight">{t('desktop:title')}</h1>
<p class="mt-3 text-gray-600 dark:text-gray-300">{t('desktop:lead')}</p>
<Toc
	items={[
		{ id: 'own-storage', title: t('desktop:own_title') },
		{ id: 'tauri', title: t('desktop:tauri_title') },
		{ id: 'without-kit', title: t('desktop:vite_title') }
	]}
/>

<section class="mt-10">
	<Heading level={2} id="own-storage" text={t('desktop:own_title')} />
	<p class="mt-2 text-gray-600 dark:text-gray-300">{t('desktop:own_text')}</p>
	<CodeBlock class="mt-3" sample={data.ownCode} />
	<p class="mt-3 text-gray-600 dark:text-gray-300">{t('desktop:own_save_text')}</p>
	<p class="mt-2 text-gray-600 dark:text-gray-300">{t('desktop:own_cookie_text')}</p>
</section>

<section class="mt-10">
	<Heading level={2} id="tauri" text={t('desktop:tauri_title')} />
	<p class="mt-2 text-gray-600 dark:text-gray-300">{t('desktop:tauri_text')}</p>
	<p class="mt-2 text-gray-600 dark:text-gray-300">{t('desktop:tauri_install_text')}</p>
	<div class="mt-3 space-y-4">
		<CodeBlock sample={data.tauriInstallCode} />
		<CodeBlock sample={data.tauriCapabilitiesCode} />
	</div>
	<p class="mt-3 text-gray-600 dark:text-gray-300">{t('desktop:tauri_dialect_text')}</p>
	<div class="mt-3 space-y-4">
		<CodeBlock sample={data.tauriI18nCode} />
		<CodeBlock sample={data.tauriLayoutCode} />
	</div>
	<p class="mt-3 text-gray-600 dark:text-gray-300">{t('desktop:tauri_negotiate_text')}</p>
	<p class="mt-3 text-gray-600 dark:text-gray-300">{t('desktop:tauri_switch_text')}</p>
	<CodeBlock class="mt-3" sample={data.tauriSwitchCode} />
	<p class="mt-3 text-gray-600 dark:text-gray-300">{t('desktop:tauri_native_text')}</p>
	<CodeBlock class="mt-3" sample={data.tauriNativeCode} />
</section>

<section class="mt-10">
	<Heading level={2} id="without-kit" text={t('desktop:vite_title')} />
	<p class="mt-2 text-gray-600 dark:text-gray-300">{t('desktop:vite_text')}</p>
	<CodeBlock class="mt-3" sample={data.viteMainCode} />
</section>
