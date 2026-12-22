<script lang="ts">
	import * as Form from '@repo/ui/components/ui/form/index.js';
	import { FieldGroup, Field } from '@repo/ui/components/ui/field/index.js';
	import { Input } from '@repo/ui/components/ui/input/index.js';
	import { Button } from '@repo/ui/components/ui/button/index.js';
	import * as Alert from '@repo/ui/components/ui/alert/index.js';
	import { Spinner } from '@repo/ui/components/ui/spinner/index.js';
	import AlertCircleIcon from '@lucide/svelte/icons/alert-circle';
	import CheckCircle2Icon from '@lucide/svelte/icons/check-circle-2';
	import { otpFormSchema, type OtpFormSchema } from './schema';
	import { type SuperValidated, type Infer, superForm } from 'sveltekit-superforms';
	import type { HTMLFormAttributes } from 'svelte/elements';
	import { cn, type WithElementRef } from '@repo/ui/lib/utils.js';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { onMount, untrack } from 'svelte';
	import { fromAction } from 'svelte/attachments';
	import Head from '@repo/ui/components/head.svelte';
	import { page } from '$app/state';

	let {
		ref = $bindable(null),
		email,
		class: className,
		form: initialForm,
		...restProps
	}: WithElementRef<HTMLFormAttributes> & {
		form: SuperValidated<Infer<OtpFormSchema>>;
		email: string;
	} = $props();

	const form = superForm(
		untrack(() => initialForm),
		{
			validators: zod4Client(otpFormSchema),
			onSubmit({ formData }) {
				formData.set('email', email);
			},
			onUpdate({ form }) {
				form.data.email = email;
			}
		}
	);

	const { form: formData, errors, message, enhance, submitting } = form;

	onMount(() => {
		$formData.email = email;
	});
</script>

<Head title="Club Member Login" />

<form
	class={cn('flex flex-col gap-6', className)}
	bind:this={ref}
	action={`?/otp&${page.url.searchParams.toString()}`}
	method="POST"
	{@attach fromAction(enhance)}
	{...restProps}
>
	<FieldGroup>
		<div class="flex flex-col items-center gap-1 text-center">
			<h1 class="text-2xl font-bold">Club Member Login</h1>
			<p class="text-sm text-balance text-muted-foreground">
				Enter the 6-digit OTP sent to your email.
			</p>
		</div>
		{#if $errors._errors || $message}
			<Alert.Root variant={$errors._errors ? 'destructive' : 'default'} class="mb-4">
				{#if $errors._errors}<AlertCircleIcon />
				{:else}
					<CheckCircle2Icon />
				{/if}
				<Alert.Description>
					<ul class="list-inside list-disc text-sm">
						{#each $errors._errors as error (error)}
							<li>{error}</li>
						{/each}
						{#if $message}
							<li>{$message}</li>
						{/if}
					</ul>
				</Alert.Description>
			</Alert.Root>
		{/if}
		<Form.Field {form} name="otp">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>OTP</Form.Label>
					<Input {...props} bind:value={$formData.otp} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
		<Field>
			<Form.Button type="submit">
				{#if $submitting}
					<Spinner class="me-2" />
					Please wait, clubapi is slow
				{:else}
					Login
				{/if}
			</Form.Button>
			<Button variant="link" onclick={() => history.back()}>Go back to email input</Button>
		</Field>
	</FieldGroup>
</form>
