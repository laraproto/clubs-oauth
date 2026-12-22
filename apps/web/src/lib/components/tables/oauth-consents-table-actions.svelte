<script lang="ts">
	import { Button } from '@repo/ui/components/ui/button/index.js';
	import EllipsisIcon from '@lucide/svelte/icons/ellipsis';
	import * as DropdownMenu from '@repo/ui/components/ui/dropdown-menu/index.js';
	import type { OAuthClient } from '@better-auth/oauth-provider';
	import { authRevokeConsent } from '#lib/auth.remote.js';
	import { refreshAll } from '$app/navigation';

	let {
		id,
		client
	}: {
		id: string;
		client: OAuthClient;
	} = $props();
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="ghost" size="icon" class="relative size-8 p-0">
				<span class="sr-only">Open menu</span>
				<EllipsisIcon />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content>
		<DropdownMenu.Group>
			<DropdownMenu.Label>Actions</DropdownMenu.Label>
			<DropdownMenu.Item class="cursor-pointer">
				{#snippet child({ props })}
					<a href={client.client_uri} {...props} target="_blank" rel="external noopener noreferrer">
						Visit {client.client_name}
					</a>
				{/snippet}
			</DropdownMenu.Item>
		</DropdownMenu.Group>
		<DropdownMenu.Separator />
		<DropdownMenu.Item
			class="cursor-pointer"
			onclick={() => authRevokeConsent(id).then(() => refreshAll())}
		>
			Revoke Authorization
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
