import type { RequestHandler } from './$types';
import { openAPIHandler } from '#lib/server/orpc/router.ts';

const handle: RequestHandler = async ({ request }) => {
	const { response } = await openAPIHandler.handle(request, {
		prefix: '/',
		context: {}
	});

	return response ?? new Response('Not found', { status: 404 });
};

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
