import { svelteDevtools } from '@sveltejs/vite-devtools-svelte';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import adapter from '@sveltejs/adapter-bun';
import { sveltekit } from '@sveltejs/kit/vite';
import type { Build } from 'bun';

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), '');

	return {
		plugins: [
			svelteDevtools(),
			tailwindcss(),
			sveltekit({
				compilerOptions: {
					// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
					experimental: { async: true }
				},
				adapter: adapter({
					buildOptions: {
						compile: {
							assets: ['./drizzle'],
							...(typeof env.BUILD_TARGET === 'string' && {
								outfile: (env.BUILD_TARGET as Build.CompileTarget) ?? 'server',
								target: (env.BUILD_TARGET as Build.CompileTarget) ?? undefined
							})
						}
					}
				}),
				experimental: { remoteFunctions: true }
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
		server: { allowedHosts: [new URL(env.ORIGIN ?? 'localhost:5173').host], port: 5174 },
		devtools: {
			apply: 'serve',
			clientAuth: true,
			allowedOrigins: [new URL(env.ORIGIN ?? 'localhost:5173').origin]
		}
	};
});
