import { ORIGIN } from '$app/env/private';
import { base } from '#lib/server/orpc/index.ts';
import { RequestHeadersHandlerPlugin, ResponseHeadersHandlerPlugin } from '@orpc/server/plugins';
import { OpenAPIGenerator } from '@orpc/openapi';
import { OpenAPIReferenceHandlerPlugin } from '@orpc/openapi/plugins';
import { OpenAPIHandler } from '@orpc/openapi/fetch';
import { CORSHandlerPlugin } from '@orpc/server/plugins';
import { ZodToJsonSchemaConverter } from '@orpc/zod';
import { authRouter } from './authenticated';

export const router = base.router({
	...authRouter
});

export const openAPIGenerator = new OpenAPIGenerator({
	converters: [new ZodToJsonSchemaConverter()]
});

export const openAPIHandler = new OpenAPIHandler(router, {
	plugins: [
		new CORSHandlerPlugin(),
		new OpenAPIReferenceHandlerPlugin({
			spec: () =>
				openAPIGenerator.generate(router, {
					base: {
						info: {
							title: 'Mock Clubapi',
							version: '1.0.0'
						},
						servers: [{ url: `${ORIGIN}` }]
					}
				})
		}),
		new RequestHeadersHandlerPlugin(),
		new ResponseHeadersHandlerPlugin()
	]
});
