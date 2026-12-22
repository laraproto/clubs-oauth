<script lang="ts">
	import type { PageProps } from './$types';
	import * as Form from '@repo/ui/components/ui/form/index.js';
	import * as Card from '@repo/ui/components/ui/card/index.js';
	import { Input } from '@repo/ui/components/ui/input/index.js';
	import { organizationUpdateSchema } from './schema';
	import { superForm, stringProxy } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { untrack } from 'svelte';
	import { fromAction } from 'svelte/attachments';

	let { data }: PageProps = $props();

	const form = superForm(
		untrack(() => data.organizationUpdateForm),
		{
			dataType: 'json',
			validators: zod4Client(organizationUpdateSchema),
			taintedMessage: null
		}
	);

	const { form: formData, enhance } = form;

	const logoUrlProxy = stringProxy(form, 'logo', {
		empty: 'null'
	});
</script>

<div class="flex flex-1 items-center justify-center gap-4">
	<Card.Root class="container w-full flex-1 flex-col">
		<form method="POST" {@attach fromAction(enhance)}>
			<Card.Header class="pb-6">
				<Card.Title>Edit Organization: {$formData.name}</Card.Title>
			</Card.Header>
			<Card.Content>
				<div class="grid flex-1 gap-2">
					<Form.Field {form} name="name">
						<Form.Control>
							{#snippet children({ props })}
								<Form.Label>Name</Form.Label>
								<Input {...props} bind:value={$formData.name} />
							{/snippet}
						</Form.Control>
						<Form.Description>Organization name.</Form.Description>
						<Form.FieldErrors />
					</Form.Field>
					<Form.Field {form} name="logo">
						<Form.Control>
							{#snippet children({ props })}
								<Form.Label>Logo</Form.Label>
								<Input {...props} bind:value={$logoUrlProxy} />
							{/snippet}
						</Form.Control>
						<Form.Description>Very optional logo for organization.</Form.Description>
						<Form.FieldErrors />
					</Form.Field>
				</div>
			</Card.Content>
			<Card.Footer class="sm:justify-end">
				<Form.Button>Submit</Form.Button>
			</Card.Footer>
		</form>
	</Card.Root>
</div>
