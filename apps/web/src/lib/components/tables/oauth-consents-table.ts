import { createColumnHelper, renderComponent } from '@tanstack/svelte-table';
import type { DataTableFeatures } from './admin-table-features.js';
import OauthConsentsTableActions from './oauth-consents-table-actions.svelte';
import type { OAuthConsentWithClient } from '#lib/types/oauth.js';

const columnHelper = createColumnHelper<DataTableFeatures, OAuthConsentWithClient>();

export const columns = columnHelper.columns([
	columnHelper.accessor('client.client_name', {
		header: 'Application Name'
	}),
	columnHelper.accessor('updatedAt', {
		cell: (info) => info.getValue()?.toDateString(),
		header: 'Authorized On'
	}),
	columnHelper.accessor('scopes', {
		header: 'Scopes'
	}),
	columnHelper.display({
		id: 'actions',
		cell: ({ row }) => {
			return renderComponent(OauthConsentsTableActions, {
				id: row.original.id,
				client: row.original.client
			});
		},
		header: 'Actions'
	})
]);
