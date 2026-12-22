<script lang="ts">
	import { Button } from '@repo/ui/components/ui/button/index.js';
	import * as Collapsible from '@repo/ui/components/ui/collapsible/index.js';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import FingerprintIcon from '@lucide/svelte/icons/fingerprint';
	import UserIcon from '@lucide/svelte/icons/user';
	import MailIcon from '@lucide/svelte/icons/mail';
	import RefreshCwIcon from '@lucide/svelte/icons/refresh-cw';
	import KeyRoundIcon from '@lucide/svelte/icons/key-round';
	import type { Component } from 'svelte';
	import { authConsent as authConsentCommand } from '#lib/auth.remote';
	import Head from '@repo/ui/components/head.svelte';

	let { data } = $props();

	type ScopeInfo = { title: string; description: string; icon: Component };

	// Mirrors scopes_supported in /.well-known/openid-configuration
	const scopeInfo: Record<string, ScopeInfo> = {
		openid: {
			title: 'Your identity',
			description: 'A unique identifier for your account, used to sign you in.',
			icon: FingerprintIcon
		},
		profile: {
			title: 'Your profile',
			description:
				'Your name, the name of your club and your role in it (member, co-leader or leader).',
			icon: UserIcon
		},
		email: {
			title: 'Your email address',
			description: 'Your email address and whether it has been verified.',
			icon: MailIcon
		},
		offline_access: {
			title: 'Ongoing access',
			description: "Keep access to the data above when you aren't actively using the app.",
			icon: RefreshCwIcon
		}
	};

	const clientName = $derived(data.oauthClient?.client_name ?? 'this app');
	const scopes = $derived(
		data.scopes.map(
			(scope) =>
				scopeInfo[scope] ?? {
					title: scope,
					description: 'Additional access requested by the app.',
					icon: KeyRoundIcon
				}
		)
	);

	let pending = $state(false);

	const authConsent = async (params: { consent: boolean }) => {
		pending = true;
		try {
			const result = await authConsentCommand(params);
			if (result && result.redirect) {
				window.location.href = result.url;
				return;
			}
		} catch (err) {
			console.error(err);
		}
		pending = false;
	};
</script>

<Head title="Authorize {clientName}?" />

<div class="flex flex-col items-center gap-1 text-center">
	<h1 class="text-2xl font-bold">Continue to {clientName}?</h1>
	<p class="text-sm text-balance text-muted-foreground">
		Authorize {clientName} to access your account{data.user?.email ? ` (${data.user.email})` : ''}?
	</p>
	<Collapsible.Root class="mt-4 w-full rounded-md bg-input/20 data-[state=open]:bg-muted">
		<Collapsible.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" class="group w-full">
					What data will be shared
					<ChevronDownIcon class="ml-auto group-data-[state=open]:rotate-180" />
				</Button>
			{/snippet}
		</Collapsible.Trigger>
		<Collapsible.Content class="p-2.5 pt-0 text-left text-sm">
			{#if scopes.length > 0}
				<ul class="flex flex-col gap-3">
					{#each scopes as scope (scope.title)}
						<li class="flex flex-row items-start gap-3">
							<scope.icon class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
							<div class="flex flex-col">
								<span class="font-medium">{scope.title}</span>
								<span class="text-muted-foreground">{scope.description}</span>
							</div>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-muted-foreground">This app hasn't requested any data.</p>
			{/if}
		</Collapsible.Content>
	</Collapsible.Root>
	<span class="flex flex-row gap-2 pt-6">
		<Button
			variant="outline"
			size="sm"
			disabled={pending}
			onclick={() => authConsent({ consent: false })}
		>
			Deny
		</Button>
		<Button
			variant="default"
			size="sm"
			disabled={pending}
			onclick={() => authConsent({ consent: true })}
		>
			Authorize
		</Button>
	</span>
</div>
