<script lang="ts">
	import EllipsisIcon from '@lucide/svelte/icons/ellipsis';
	import * as Sidebar from '@repo/ui/components/ui/sidebar/index.js';
	import { resolve } from '$app/paths';
	import { useUserState } from '#lib/userContext.svelte';

	const userState = useUserState();
</script>

<Sidebar.Group class="group-data-[collapsible=icon]:hidden">
	<Sidebar.GroupLabel>Applications</Sidebar.GroupLabel>
	<Sidebar.GroupContent class="flex flex-col gap-2">
		<Sidebar.Menu>
			{#each userState.oauthClients?.slice(0, 4) || [] as item (item.client_id)}
				<Sidebar.MenuItem>
					<Sidebar.MenuButton>
						{#snippet child({ props })}
							<a
								href={resolve('/developer/applications/[app]', {
									app: item.client_id
								})}
								{...props}
							>
								<span>{item.client_name}</span>
							</a>
						{/snippet}
					</Sidebar.MenuButton>
				</Sidebar.MenuItem>
			{/each}
			{#if userState.oauthClients?.length === 0}
				<Sidebar.MenuItem>
					<Sidebar.MenuButton>
						<span>No Applications</span>
					</Sidebar.MenuButton>
				</Sidebar.MenuItem>
			{/if}
			{#if userState.oauthClients && userState.oauthClients?.length > 4}
				<Sidebar.MenuItem>
					<Sidebar.MenuButton>
						{#snippet child({ props })}
							<a href={resolve('/developer/applications')} {...props}>
								<EllipsisIcon />
								<span>More</span>
							</a>
						{/snippet}
					</Sidebar.MenuButton>
				</Sidebar.MenuItem>
			{/if}
		</Sidebar.Menu>
	</Sidebar.GroupContent>
</Sidebar.Group>
