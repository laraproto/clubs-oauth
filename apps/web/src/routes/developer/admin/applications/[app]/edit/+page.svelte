<script lang="ts">
	import Head from '@repo/ui/components/head.svelte';
	import type { PageProps } from './$types';
	import EditApplication from './edit-application.svelte';

	let { data }: PageProps = $props();
</script>

<Head title={`Admin Application Edit: ${data.app.name || 'Not Found'}`} />

<div class="flex flex-1 items-center justify-center">
	<EditApplication form={data.editApplicationForm} />
</div>
