import { ScalarApiReference } from '@scalar/sveltekit';
import { ORIGIN } from '$app/env/private';
import type { RequestHandler } from './$types';

const render = ScalarApiReference({
	url: `${ORIGIN}/spec.json`,
	title: 'Mock Clubapi',
	setPageTitle: ({ document }) => `${document.title}`
});

export const GET: RequestHandler = () => {
	return render();
};
