<script lang="ts">
	import type { Auth } from '#lib/server/auth.js';
	import { createUserState } from '#lib/userContext.svelte';
	import type { OAuthClient } from '@better-auth/oauth-provider';
	import type { Organization } from 'better-auth/plugins/organization';
	import type { Snippet } from 'svelte';

	let {
		user,
		oauthClients,
		organizations,
		session,
		children
	}: {
		user: Auth['$Infer']['Session']['user'];
		session: Auth['$Infer']['Session']['session'];
		oauthClients: OAuthClient[] | null;
		organizations: Organization[] | null;
		children?: Snippet;
	} = $props();

	createUserState({
		user: () => user,
		session: () => session,
		oauthClients: () => oauthClients,
		organizations: () => organizations
	});
</script>

{@render children?.()}
