<script lang="ts">
	import BellIcon from '@lucide/svelte/icons/bell';
	import ChevronsUpDownIcon from '@lucide/svelte/icons/chevrons-up-down';
	import LogOutIcon from '@lucide/svelte/icons/log-out';
	import * as Avatar from '@repo/ui/components/ui/avatar/index.js';
	import * as DropdownMenu from '@repo/ui/components/ui/dropdown-menu/index.js';
	import * as Sidebar from '@repo/ui/components/ui/sidebar/index.js';
	import { useSidebar } from '@repo/ui/components/ui/sidebar/index.js';
	import { goto } from '$app/navigation';
	import { signout } from '#lib/auth.remote';
	import { resolve } from '$app/paths';
	import ConfirmDialog from './confirm-dialog.svelte';
	import { useUserState } from '#lib/userContext.svelte';

	let logoutConfirmDialog = $state(false);

	const sidebar = useSidebar();
	const userState = useUserState();
</script>

<Sidebar.Menu>
	<Sidebar.MenuItem>
		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
				{#snippet child({ props })}
					<Sidebar.MenuButton
						{...props}
						size="lg"
						class="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
					>
						<Avatar.Root class="size-8 rounded-lg">
							<Avatar.Image src={userState.user.image} alt={userState.user.name.split(' ')[0]} />
							<Avatar.Fallback class="rounded-lg">
								{userState.user.name.charAt(0).toUpperCase()}
							</Avatar.Fallback>
						</Avatar.Root>
						<div class="grid flex-1 text-start text-sm leading-tight">
							<!-- Is this so I don't deadname myself? Maybe - Lara -->
							<span class="truncate font-medium">{userState.user.name.split(' ')[0]}</span>
							<span data-sentry-mask class="sentry-mask truncate text-xs">
								{userState.user.email}
							</span>
						</div>
						<ChevronsUpDownIcon class="ms-auto size-4" />
					</Sidebar.MenuButton>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content
				class="w-(--bits-dropdown-menu-anchor-width) min-w-56 rounded-lg"
				side={sidebar.isMobile ? 'bottom' : 'right'}
				align="end"
				sideOffset={4}
			>
				<DropdownMenu.Label class="p-0 font-normal">
					<div class="flex items-center gap-2 px-1 py-1.5 text-start text-sm">
						<Avatar.Root class="size-8 rounded-lg">
							<Avatar.Image src={userState.user.image} alt={userState.user.name} />
							<Avatar.Fallback class="rounded-lg">
								{userState.user.name.charAt(0).toUpperCase()}
							</Avatar.Fallback>
						</Avatar.Root>
						<div class="grid flex-1 text-start text-sm leading-tight">
							<span class="truncate font-medium">{userState.user.name.split(' ')[0]}</span>
							<span data-sentry-mask class="sentry-mask truncate text-xs">
								{userState.user.email}
							</span>
						</div>
					</div>
				</DropdownMenu.Label>
				<DropdownMenu.Separator />
				<DropdownMenu.Group>
					<DropdownMenu.Item disabled>
						<BellIcon />
						Notifications (got lazy)
					</DropdownMenu.Item>
				</DropdownMenu.Group>
				<DropdownMenu.Separator />
				<DropdownMenu.Item
					class="cursor-pointer"
					onclick={async () => {
						logoutConfirmDialog = true;
					}}
				>
					<LogOutIcon />
					Log out
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</Sidebar.MenuItem>
</Sidebar.Menu>

<ConfirmDialog
	bind:open={logoutConfirmDialog}
	title="Are you sure you want to log out?"
	description="You will be logged out of your current session."
	onConfirm={async () => {
		await signout();
		logoutConfirmDialog = false;
		await goto(resolve('/auth/signin'), {
			refreshAll: true
		});
	}}
	onCancel={() => {
		logoutConfirmDialog = false;
	}}
/>
