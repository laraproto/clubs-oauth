import { sentrySvelteKit } from '@sentry/sveltekit/vite';
import { svelteDevtools } from '@sveltejs/vite-devtools-svelte';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import adapter from '@sveltejs/adapter-bun';
import { sveltekit } from '@sveltejs/kit/vite';
import type { Adapter } from '@sveltejs/kit';
import type { Build } from 'bun';
import pkg from './package.json' with { type: 'json' };

/**
 * Sentry deletes source maps after uploading them, but the adapter has already embedded the client
 * files in the executable by then, so the maps would be served publicly. Leave them out.
 */
const withoutClientSourceMaps = (base: Adapter): Adapter => ({
	...base,
	adapt: (builder) =>
		base.adapt(
			Object.create(builder, {
				writeClient: {
					value: (dest: string) =>
						builder.writeClient(dest).filter((file) => !file.endsWith('.map'))
				}
			})
		)
});

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), '');
	const release = `clubs-oauth-web@${pkg.version}`;

	return {
		define: { __SENTRY_RELEASE__: JSON.stringify(release) },
		optimizeDeps: {
			exclude: ['bun']
		},
		plugins: [
			svelteDevtools(),
			sentrySvelteKit({
				org: 'laras-projects',
				project: 'clubs-oauth-web',
				authToken: env.SENTRY_AUTH_TOKEN,
				release: { name: release },
				// source maps can only be uploaded with a token
				autoUploadSourceMaps: !!env.SENTRY_AUTH_TOKEN,
				telemetry: false
			}),
			tailwindcss(),
			sveltekit({
				compilerOptions: {
					// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
					experimental: { async: true }
				},
				adapter: withoutClientSourceMaps(
					adapter({
						buildOptions: {
							compile: {
								assets: ['./drizzle'],
								...(typeof env.BUILD_TARGET === 'string' && {
									outfile: (env.BUILD_TARGET as Build.CompileTarget) ?? 'server',
									target: (env.BUILD_TARGET as Build.CompileTarget) ?? undefined
								})
							}
						}
					})
				),
				// Replaced by handleCsrf in hooks.server.ts, which exempts the OAuth server-to-server endpoints.
				csrf: { trustedOrigins: ['*'] },
				experimental: { remoteFunctions: true },
				tracing: { server: true }
			})
		],
		test: {
			expect: { requireAssertions: true },
			projects: [
				{
					extends: './vite.config.ts',
					test: {
						name: 'client',
						browser: {
							enabled: true,
							provider: playwright(),
							instances: [{ browser: 'chromium', headless: true }]
						},
						include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
						exclude: ['src/lib/server/**']
					}
				},

				{
					extends: './vite.config.ts',
					test: {
						name: 'server',
						environment: 'node',
						include: ['src/**/*.{test,spec}.{js,ts}'],
						exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
					}
				}
			]
		},
		server: { allowedHosts: [new URL(env.ORIGIN ?? 'localhost:5173').host] },
		devtools: {
			apply: 'serve',
			clientAuth: true,
			allowedOrigins: [new URL(env.ORIGIN ?? 'localhost:5173').origin]
		}
	};
});
