<script lang="ts">
	import Head from '@repo/ui/components/head.svelte';
	import * as Card from '@repo/ui/components/ui/card/index.js';
	import * as Dialog from '@repo/ui/components/ui/dialog/index.js';
	import * as Avatar from '@repo/ui/components/ui/avatar/index.js';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import { Separator } from '@repo/ui/components/ui/separator/index.js';
	import * as Form from '@repo/ui/components/ui/form/index.js';
	import { Input } from '@repo/ui/components/ui/input/index.js';
	import * as DropdownMenu from '@repo/ui/components/ui/dropdown-menu/index.js';
	import * as Select from '@repo/ui/components/ui/select/index.js';
	import { addMemberSchema } from './schema';
	import {
		removeMember,
		updateMemberRole,
		deleteOrganization,
		leaveOrganization
	} from './data.remote';
	import { superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { untrack } from 'svelte';
	import { fromAction } from 'svelte/attachments';
	import { Button, buttonVariants } from '@repo/ui/components/ui/button/index.js';
	import { resolve } from '$app/paths';
	import { refreshAll } from '$app/navigation';
	import type { PageProps } from './$types';
	import ConfirmDialog from '#lib/components/confirm-dialog.svelte';
	import { useUserState } from '#lib/userContext.svelte';

	let { data }: PageProps = $props();

	let dialogState = $state({
		deleteOrganizationDialogOpen: false,
		addMemberDialogOpen: false,
		updateRoleDialogOpen: false,
		removeMemberDialogOpen: false,
		leaveOrganizationDialogOpen: false
	});

	let targetMemberId = $state<string | null>(null);

	const roles = [
		{
			value: 'admin',
			label: 'Admin'
		},
		{
			value: 'member',
			label: 'Member (read-only)'
		}
	];

	const triggerContent = $derived(
		roles.find((f) => f.value === $formData.role)?.label ?? 'Select a role'
	);

	const form = superForm(
		untrack(() => data.addMemberForm),
		{
			dataType: 'json',
			validators: zod4Client(addMemberSchema),
			onResult({ result }) {
				if (result.type !== 'success') {
					return;
				}
				dialogState.addMemberDialogOpen = false;
			}
		}
	);

	const { form: formData, enhance } = form;

	const userState = useUserState();
</script>

<Head title="Organization" />

{#if data.organization}
	<div class="container mx-auto my-8 flex flex-col gap-4 px-4">
		<div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
			<div class="flex flex-col gap-4 lg:col-span-1 lg:row-span-3">
				<Card.Root class="relative mx-auto w-full pt-0">
					<div class="absolute inset-0 z-15 aspect-video bg-black/35"></div>
					<img
						src={data.organization?.logo || 'https://placehold.co/600x400?text=No+Image'}
						alt={data.organization?.name}
						class="relative z-20 aspect-video w-full object-cover"
					/>
					<Card.Header>
						<Card.Title class="flex flex-row items-center">
							{data.organization?.name}
						</Card.Title>
					</Card.Header>
					<Card.Footer>
						<Button class="w-full" href={resolve('/developer/organization/edit')} size="lg">
							Edit
						</Button>
					</Card.Footer>
				</Card.Root>
				<Card.Root class="border border-destructive bg-destructive/20">
					<Card.Header>
						<Card.Title>Danger Zone</Card.Title>
					</Card.Header>
					<Card.Content>
						<Button
							variant="destructive"
							class="mt-2 w-full"
							onclick={() => (dialogState.deleteOrganizationDialogOpen = true)}
							disabled={data.memberData?.members.find((m) => m.userId === userState.user?.id)
								?.role !== 'owner'}
						>
							Delete Organization
						</Button>
					</Card.Content>
				</Card.Root>
			</div>
			<div class="lg:col-span-2">
				<Card.Root class="h-full">
					<Card.Header>
						<Card.Title>Members</Card.Title>
					</Card.Header>
					<Card.Content>
						{#each data.memberData?.members as member (member.id)}
							<span class="flex flex-row items-center py-4">
								<Avatar.Root class="size-6 rounded-lg">
									<Avatar.Image
										src={member.user.image}
										alt={member.user.name?.charAt(0).toUpperCase()}
									/>
									<Avatar.Fallback>{member.user.name?.charAt(0).toUpperCase()}</Avatar.Fallback>
								</Avatar.Root>
								<div class="flex flex-1 items-center justify-between gap-2">
									<span>
										<span class="ml-2 text-sm font-medium">{member.user.name.split(' ')[0]}</span>
										<span class="text-muted-foreground">({member.user.email})</span>
									</span>
									<span class="block">
										<span class="inline-block text-muted-foreground">
											{let role = $derived.by(
												() => member.role.charAt(0).toUpperCase() + member.role.slice(1)
											)}
											{#if member.role !== 'owner' && data.memberData?.members.find((m) => m.userId === userState.user?.id)?.role === 'owner'}
												<DropdownMenu.Root>
													<DropdownMenu.Trigger class="flex items-center gap-1">
														{role}
														<ChevronDownIcon data-icon="inline-end" class="size-3.5" />
													</DropdownMenu.Trigger>
													<DropdownMenu.Content align="center">
														{#each roles as r (r.value)}
															<DropdownMenu.Item
																class="cursor-pointer"
																onclick={() =>
																	updateMemberRole({
																		organizationId: data.organization?.id as string,
																		memberId: member.id,
																		role: r.value as 'admin' | 'member'
																	}).then(() => refreshAll())}
															>
																{r.label}
															</DropdownMenu.Item>
														{/each}
													</DropdownMenu.Content>
												</DropdownMenu.Root>
											{:else}
												{role}
											{/if}
										</span>
										{#if member.role !== 'owner'}
											<Button
												variant="destructive"
												size="sm"
												onclick={() => {
													targetMemberId = member.id;
													dialogState.removeMemberDialogOpen = true;
												}}
											>
												Remove
											</Button>
											<!-- eslint-disable-next-line svelte/no-dupe-else-if-blocks -->
										{:else if member.userId == userState.user?.id && member.role !== 'owner'}
											<Button
												variant="destructive"
												size="sm"
												onclick={() => (dialogState.leaveOrganizationDialogOpen = true)}
											>
												Leave
											</Button>
										{/if}
									</span>
								</div>
							</span>
						{/each}
						<Separator class="my-2" />
						<Button class="mt-2 w-full" onclick={() => (dialogState.addMemberDialogOpen = true)}>
							Add Member
						</Button>
					</Card.Content>
				</Card.Root>
			</div>
		</div>
	</div>

	<ConfirmDialog
		bind:open={dialogState.deleteOrganizationDialogOpen}
		variant="destructive"
		title="Delete Organization"
		description="Are you sure you want to delete this organization? This action cannot be undone."
		formCommand={deleteOrganization}
	>
		<input {...deleteOrganization.fields.organizationId.as('hidden', data.organization?.id)} />
	</ConfirmDialog>

	<ConfirmDialog
		bind:open={dialogState.removeMemberDialogOpen}
		variant="destructive"
		title="Remove Member"
		description="Are you sure you want to remove this member from the organization? This action cannot be undone."
		formCommand={removeMember}
	>
		<input {...removeMember.fields.memberId.as('hidden', targetMemberId!)} />
		<input {...removeMember.fields.organizationId.as('hidden', data.organization?.id)} />
	</ConfirmDialog>

	<ConfirmDialog
		bind:open={dialogState.leaveOrganizationDialogOpen}
		variant="destructive"
		title="Leave Organization"
		description="Are you sure you want to leave this organization? This action cannot be undone."
		formCommand={leaveOrganization}
	>
		<input {...leaveOrganization.fields.organizationId.as('hidden', data.organization?.id)} />
	</ConfirmDialog>

	<Dialog.Root bind:open={dialogState.addMemberDialogOpen}>
		<Dialog.Content>
			<form action="?/addMember" method="POST" {@attach fromAction(enhance)}>
				<div class="flex items-center gap-2 pt-4">
					<div class="grid flex-1 gap-2">
						<Form.Field {form} name="email">
							<Form.Control>
								{#snippet children({ props })}
									<Form.Label>Email</Form.Label>
									<Input {...props} bind:value={$formData.email} />
								{/snippet}
							</Form.Control>
							<Form.FieldErrors />
						</Form.Field>
						<Form.Field {form} name="role">
							<Form.Control>
								{#snippet children({ props })}
									<Form.Label>Role</Form.Label>
									<Select.Root {...props} type="single" bind:value={$formData.role}>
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
												<Select.Item value="" label="Select a role" disabled>
													Select a role
												</Select.Item>
											</Select.Group>
										</Select.Content>
									</Select.Root>
								{/snippet}
							</Form.Control>
							<Form.FieldErrors />
						</Form.Field>
					</div>
				</div>
				<Dialog.Footer class="sm:justify-end">
					<Dialog.Close type="reset" class={buttonVariants()}>Close</Dialog.Close>
					<Form.Button>Submit</Form.Button>
				</Dialog.Footer>
			</form>
		</Dialog.Content>
	</Dialog.Root>
{:else}
	<div class="container mx-auto my-8 flex flex-col gap-4 px-4">
		<Card.Root class="mx-auto w-full max-w-sm">
			<Card.Header>
				<Card.Title>Organization Not Found</Card.Title>
			</Card.Header>
			<Card.Content>Select or create an organization to access the organization page.</Card.Content>
		</Card.Root>
	</div>
{/if}
