<script lang="ts">
	import Head from '@repo/ui/components/head.svelte';
	import OAuthStats from '#lib/components/oauth-stats.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Head title="Admin Overview" />

<OAuthStats stats={data.stats} apps={data.apps} app={data.app} />
