<script lang="ts">
	import type { PageProps } from './$types';
	import * as Card from '@repo/ui/components/ui/card/index.js';
	import { Button } from '@repo/ui/components/ui/button/index.js';

	let { data }: PageProps = $props();
</script>

<div class="flex flex-1 items-center justify-center gap-4">
	<Card.Root class="w-full max-w-md">
		<Card.Header>
			<Card.Title>Join {data.invitation.organizationName}</Card.Title>
			<Card.Description>
				{data.invitation.inviterEmail} invited you to join
				<strong>{data.invitation.organizationName}</strong> as {data.invitation.role}.
			</Card.Description>
		</Card.Header>
		<Card.Content class="text-sm text-muted-foreground">
			This invitation expires on {new Date(data.invitation.expiresAt).toLocaleString()}.
		</Card.Content>
		<Card.Footer class="flex justify-end gap-2">
			<form method="POST" action="?/decline">
				<Button type="submit" variant="outline">Decline</Button>
			</form>
			<form method="POST" action="?/accept">
				<Button type="submit">Accept</Button>
			</form>
		</Card.Footer>
	</Card.Root>
</div>
