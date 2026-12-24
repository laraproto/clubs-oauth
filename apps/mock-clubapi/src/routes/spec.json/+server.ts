import type { RequestHandler } from './$types';
import { ORIGIN } from '$app/env/private';
import { openAPIGenerator, router } from '#lib/server/orpc/router.ts';

export const GET: RequestHandler = async () => {
	const spec = await openAPIGenerator.generate(router, {
		base: {
			info: {
				title: 'Mock Clubapi',
				version: '1.0.0'
			},
			servers: [{ url: ORIGIN }],
			components: {
				securitySchemes: {
					apiKeyAuth: {
						type: 'apiKey',
						in: 'header',
						name: 'Authorization'
					}
				}
			}
		}
	});
	return new Response(JSON.stringify(spec));
};
