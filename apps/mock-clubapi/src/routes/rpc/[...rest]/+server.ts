import type { RequestHandler } from './$types';
import { onError } from '@orpc/server';
import { RPCHandler } from '@orpc/server/fetch';
import { router } from '#lib/server/orpc/router.ts';
import { RequestHeadersHandlerPlugin, ResponseHeadersHandlerPlugin } from '@orpc/server/plugins';

const handler = new RPCHandler(router, {
	interceptors: [
		onError((error) => {
			console.error(error);
		})
	],
	plugins: [new RequestHeadersHandlerPlugin(), new ResponseHeadersHandlerPlugin()]
});

const handle: RequestHandler = async ({ request }) => {
	const { response } = await handler.handle(request, {
		prefix: '/rpc',
		context: {} // Provide initial context if needed, can be an async function
	});

	return response ?? new Response('Not found', { status: 404 });
};

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
