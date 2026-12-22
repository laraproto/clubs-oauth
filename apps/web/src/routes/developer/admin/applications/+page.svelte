<script lang="ts">
	import Head from '@repo/ui/components/head.svelte';
	import * as Card from '@repo/ui/components/ui/card/index.js';
	import { Button } from '@repo/ui/components/ui/button/index.js';
	import * as Avatar from '@repo/ui/components/ui/avatar/index.js';
	import LinkIcon from '@lucide/svelte/icons/link';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Head title="Admin Applications" />

<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
	{#each data.applications as app (app.clientId)}
		<Card.Root class="relative mx-auto w-full max-w-sm pt-0">
			<div class="absolute inset-0 z-15 aspect-video bg-black/35"></div>
			<img
				src={app.icon || 'https://placehold.co/600x400?text=No+Image'}
				alt={app.name}
				class="relative z-20 aspect-video w-full object-cover"
			/>
			<Card.Header>
				<Card.Title class="flex flex-row items-center">
					{app.name}
					{#if app.uri}
						<a href={app.uri} rel="external noopener noreferrer" target="_blank">
							<LinkIcon
								class="ml-2 size-4 text-muted-foreground hover:cursor-pointer hover:text-primary"
							/>
						</a>
					{/if}
				</Card.Title>
			</Card.Header>
			<Card.Footer>
				<span class="flex flex-row items-center">
					<Avatar.Root class="size-6 rounded-lg">
						<Avatar.Image
							src={app.organization?.logo}
							alt={app.organization?.name?.charAt(0).toUpperCase()}
						/>
						<Avatar.Fallback>{app.organization?.name?.charAt(0).toUpperCase()}</Avatar.Fallback>
					</Avatar.Root>
					<span class="ml-2 text-sm font-medium">{app.organization?.name}</span>
				</span>
				<span class="ml-auto text-sm font-medium text-muted-foreground">
					<Button
						variant="outline"
						href={resolve('/developer/admin/applications/[app]', { app: app.clientId })}
						size="sm"
					>
						Edit
					</Button>
				</span>
			</Card.Footer>
		</Card.Root>
	{/each}
</div>
