<script lang="ts">
	import Head from '@repo/ui/components/head.svelte';
	import CircleWarnIcon from '@lucide/svelte/icons/circle-exclamation-point';
	import * as Alert from '@repo/ui/components/ui/alert/index.js';
	import * as Card from '@repo/ui/components/ui/card/index.js';
	import * as Form from '@repo/ui/components/ui/form/index.js';
	import { Input } from '@repo/ui/components/ui/input/index.js';
	import * as Select from '@repo/ui/components/ui/select/index.js';
	import { setClubSchema } from './schema';
	import { superForm, stringProxy } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { untrack } from 'svelte';
	import { fromAction } from 'svelte/attachments';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const roles = [
		{
			value: 'leader',
			label: 'Leader'
		},
		{
			value: 'co-leader',
			label: 'Co-leader'
		},
		{
			value: 'member',
			label: 'Member'
		},
		{
			value: '',
			label: 'None'
		}
	];

	const triggerContent = $derived(roles.find((f) => f.value === $formData.role)?.label ?? 'None');

	const form = superForm(
		untrack(() => data.setClubForm),
		{
			dataType: 'json',
			validators: zod4Client(setClubSchema)
		}
	);

	const nameProxy = stringProxy(form, 'club', {
		empty: 'null'
	});

	const roleProxy = stringProxy(form, 'role', {
		empty: 'null'
	});

	const { form: formData, enhance } = form;
</script>

<Head title="Admin Debug" />

<div class="container mx-auto my-8 flex flex-col gap-4 px-4">
	<div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
		<div class="flex flex-col gap-4 lg:col-span-1 lg:row-span-1">
			<Card.Root class="min-h-full">
				<form action="?/setClub" method="POST" {@attach fromAction(enhance)}>
					<Card.Header>
						<Card.Title class="flex flex-row items-center">Set club</Card.Title>
						<Card.Description>
							Almost entirely a debug tool but it may have some use for admins
						</Card.Description>
					</Card.Header>
					<Card.Content>
						<Alert.Root variant="default" class="my-2 max-w-md">
							<CircleWarnIcon />
							<Alert.Title>Warning</Alert.Title>
							<Alert.Description>
								A club set here is kept through sign-in and authorization instead of being looked up
								from the Clubs API. Clear the club name to go back to your real membership.
							</Alert.Description>
						</Alert.Root>
						<div class="flex items-center gap-2 pt-4">
							<div class="grid flex-1 gap-2">
								<Form.Field {form} name="club">
									<Form.Control>
										{#snippet children({ props })}
											<Form.Label>Club Name</Form.Label>
											<Input {...props} bind:value={$nameProxy} />
										{/snippet}
									</Form.Control>
									<Form.FieldErrors />
								</Form.Field>
								<Form.Field {form} name="role">
									<Form.Control>
										{#snippet children({ props })}
											<Form.Label>Role</Form.Label>
											<Select.Root {...props} type="single" bind:value={$roleProxy}>
												<Select.Trigger {...props} class="w-full">
													{triggerContent}
												</Select.Trigger>
												<Select.Content>
													<Select.Group>
														{#each roles as role (role.value)}
															<Select.Item value={role.value} label={role.label}>
																{role.label}
															</Select.Item>
														{/each}
													</Select.Group>
												</Select.Content>
											</Select.Root>
										{/snippet}
									</Form.Control>
									<Form.FieldErrors />
								</Form.Field>
							</div>
						</div>
					</Card.Content>
					<Card.Footer class="sm:justify-end">
						<Form.Button>Submit</Form.Button>
					</Card.Footer>
				</form>
			</Card.Root>
		</div>
	</div>
</div>
