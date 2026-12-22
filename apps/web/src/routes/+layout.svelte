<script lang="ts">
	import './layout.css';
	import { ModeWatcher } from 'mode-watcher';
	import { Toaster } from '@repo/ui/components/ui/sonner/index.js';
	import { getFlash } from 'sveltekit-flash-message';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import * as Tooltip from '@repo/ui/components/ui/tooltip/index.js';
	import favicon from '#lib/assets/favicon.svg';
	import { onNavigate } from '$app/navigation';

	let { children } = $props();

	onNavigate((navigation) => {
		if (navigation.shallow && navigation.type === 'goto') return;
		if (!document.startViewTransition) return;

		return new Promise((resolve) => {
			try {
				document.startViewTransition(async () => {
					resolve();
					await navigation.complete;
				});
			} catch (e) {
				if (e instanceof Error && (e.name === 'AbortError' || e.name === 'InvalidStateError')) {
					// Ignore AbortError
				} else {
					throw e;
				}
				resolve();
			}
		});
	});

	const flash = getFlash(page);

	$effect(() => {
		if (!$flash) return;

		if ($flash.type === 'success') {
			toast.success($flash.message);
		} else if ($flash.type === 'error') {
			toast.error($flash.message);
		} else if ($flash.type === 'info') {
			toast($flash.message);
		}

		// Clear the flash message to avoid double-toasting.
		$flash = undefined;
	});
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>
<ModeWatcher />
<Toaster />
<Tooltip.Provider>
	{@render children?.()}
</Tooltip.Provider>
