<script lang="ts">
	import * as Card from '@repo/ui/components/ui/card/index.js';
	import * as Chart from '@repo/ui/components/ui/chart/index.js';
	import * as Popover from '@repo/ui/components/ui/popover/index.js';
	import * as Select from '@repo/ui/components/ui/select/index.js';
	import * as ToggleGroup from '@repo/ui/components/ui/toggle-group/index.js';
	import { RangeCalendar } from '@repo/ui/components/ui/range-calendar/index.js';
	import { Button } from '@repo/ui/components/ui/button/index.js';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import { AreaChart, BarChart } from 'layerchart';
	import { scaleBand, scaleUtc } from 'd3-scale';
	import { curveMonotoneX } from 'd3-shape';
	import { parseDate } from '@internationalized/date';
	import type { DateRange } from 'bits-ui';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { STAT_PRESETS, MAX_CUSTOM_DAYS, todayUtc, type StatPreset } from '#lib/stats-window';
	import type { AppOption, OAuthStats } from '#lib/server/stats';

	let {
		stats,
		apps,
		app
	}: {
		stats: OAuthStats;
		/** Apps the viewer may scope to. */
		apps: AppOption[];
		/** The app currently scoped to, or `null` for all of them. */
		app: string | null;
	} = $props();

	const ALL_APPS = 'all';

	const presets = Object.entries(STAT_PRESETS) as [StatPreset, { label: string }][];
	const statWindow = $derived(stats.window);
	const showTopClients = $derived(!app && apps.length > 1);
	const appName = $derived(apps.find((a) => a.clientId === app)?.name ?? 'All applications');

	// Dates arrive as YYYY-MM-DD strings (cheap to serialize); the time scale needs Date objects.
	const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
	const daily = $derived(stats.daily.map((d) => ({ ...d, date: toDate(d.day) })));

	const number = new Intl.NumberFormat();
	// Counts are whole numbers, but d3 fills small domains (e.g. 0–2) with 0.2-step ticks.
	// Keep d3's nice tick positions and drop the fractional ones.
	const wholeTicks = (scale: { ticks?: (count?: number) => number[] }) =>
		scale.ticks?.().filter(Number.isInteger);
	// Axis labels only; the tooltip still shows the full name.
	const appLabel = (name: string) => (name.length > 18 ? `${name.slice(0, 17)}…` : name);
	const shortDate = (d: Date) =>
		d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
	const longDate = (d: Date) =>
		d.toLocaleDateString(undefined, {
			weekday: 'short',
			month: 'short',
			day: 'numeric',
			year: 'numeric',
			timeZone: 'UTC'
		});
	const dayRange = (from: string, to: string) =>
		new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).formatRange(
			toDate(from),
			toDate(to)
		);

	const windowLabel = $derived(
		statWindow.preset === 'custom'
			? dayRange(statWindow.from, statWindow.to)
			: `Last ${STAT_PRESETS[statWindow.preset].label}`
	);

	const activityConfig = {
		authorizations: { label: 'Authorizations', color: 'var(--chart-2)' },
		activeUsers: { label: 'Active users', color: 'var(--chart-4)' }
	} satisfies Chart.ChartConfig;

	const usersConfig = {
		totalUsers: { label: 'Total users', color: 'var(--chart-2)' }
	} satisfies Chart.ChartConfig;

	const clientsConfig = {
		activeUsers: { label: 'Active users', color: 'var(--chart-2)' },
		authorizations: { label: 'Authorizations', color: 'var(--chart-4)' }
	} satisfies Chart.ChartConfig;

	const summary = $derived([
		{ label: 'Total users', value: stats.totals.users, hint: 'All time' },
		{ label: 'New users', value: stats.totals.newUsersInRange, hint: windowLabel },
		{ label: 'Authorizations', value: stats.totals.authorizationsInRange, hint: windowLabel },
		{ label: 'Active users', value: stats.totals.activeUsersInRange, hint: windowLabel }
	]);

	/** Everything lives in the URL, so views are linkable and the server load does the work. */
	function navigate(params: Record<string, string | null>) {
		const url = new URL(page.url.href);
		for (const [key, value] of Object.entries(params)) {
			if (value === null) url.searchParams.delete(key);
			else url.searchParams.set(key, value);
		}
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(url, { replace: true, reset: false });
	}

	function setApp(value: string) {
		navigate({ app: value === ALL_APPS ? null : value });
	}

	function setPreset(value: string) {
		// A single-select toggle group emits '' when the active item is clicked again; ignore it.
		if (!value || value === statWindow.preset) return;
		navigate({ range: value, from: null, to: null });
	}

	// Custom range picker. Only commits once both ends are chosen.
	let customOpen = $state(false);
	let customRange = $state<DateRange | undefined>();
	const maxDay = parseDate(todayUtc());

	function openCustom(open: boolean) {
		customOpen = open;
		if (open) customRange = { start: parseDate(statWindow.from), end: parseDate(statWindow.to) };
	}

	function commitCustom(range: DateRange) {
		if (!range.start || !range.end) return;
		customOpen = false;
		navigate({ from: range.start.toString(), to: range.end.toString(), range: null });
	}
</script>

<div class="flex flex-col gap-4">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<Select.Root type="single" value={app ?? ALL_APPS} onValueChange={setApp}>
			<Select.Trigger class="w-64" aria-label="Application">
				<span class="truncate">{appName}</span>
			</Select.Trigger>
			<Select.Content>
				<Select.Group>
					<Select.Item value={ALL_APPS} label="All applications" />
				</Select.Group>
				{#if apps.length > 0}
					<Select.Separator />
					<Select.Group>
						{#each apps as option (option.clientId)}
							<Select.Item value={option.clientId} label={option.name} />
						{/each}
					</Select.Group>
				{/if}
			</Select.Content>
		</Select.Root>

		<div class="flex flex-wrap items-center gap-2">
			<ToggleGroup.Root
				type="single"
				variant="outline"
				size="sm"
				value={statWindow.preset === 'custom' ? '' : statWindow.preset}
				onValueChange={setPreset}
				aria-label="Time range"
			>
				{#each presets as [value, { label }] (value)}
					<ToggleGroup.Item {value}>{label}</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>

			<Popover.Root open={customOpen} onOpenChange={openCustom}>
				<Popover.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							variant={statWindow.preset === 'custom' ? 'secondary' : 'outline'}
							size="sm"
						>
							<CalendarIcon data-icon="inline-start" />
							{statWindow.preset === 'custom' ? windowLabel : 'Custom'}
						</Button>
					{/snippet}
				</Popover.Trigger>
				<Popover.Content class="w-auto p-0" align="end">
					<RangeCalendar
						bind:value={customRange}
						onValueChange={commitCustom}
						numberOfMonths={2}
						maxValue={maxDay}
						placeholder={customRange?.end ?? maxDay}
						maxDays={MAX_CUSTOM_DAYS}
					/>
				</Popover.Content>
			</Popover.Root>
		</div>
	</div>

	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
		{#each summary as item (item.label)}
			<Card.Root>
				<Card.Header>
					<Card.Description>{item.label}</Card.Description>
					<Card.Title class="text-3xl tabular-nums">{number.format(item.value)}</Card.Title>
				</Card.Header>
				<Card.Footer>
					<span class="text-sm text-muted-foreground">{item.hint}</span>
				</Card.Footer>
			</Card.Root>
		{/each}
	</div>

	<Card.Root>
		<Card.Header>
			<Card.Title>Authorizations</Card.Title>
			<Card.Description>
				Authorizations per day and the distinct users behind them · {windowLabel}
			</Card.Description>
		</Card.Header>
		<Card.Content>
			<Chart.Container config={activityConfig} class="aspect-auto h-64 w-full">
				<AreaChart
					data={daily}
					x="date"
					xScale={scaleUtc()}
					series={[
						{
							key: 'authorizations',
							label: activityConfig.authorizations.label,
							color: activityConfig.authorizations.color
						},
						{
							key: 'activeUsers',
							label: activityConfig.activeUsers.label,
							color: activityConfig.activeUsers.color
						}
					]}
					legend
					seriesLayout="overlap"
					props={{
						area: { curve: curveMonotoneX, 'fill-opacity': 0.3, line: { class: 'stroke-2' } },
						xAxis: { format: shortDate, ticks: Math.min(daily.length, 7) },
						yAxis: { format: (v: number) => number.format(v), ticks: wholeTicks }
					}}
				>
					{#snippet tooltip()}
						<Chart.Tooltip indicator="line" labelFormatter={longDate} />
					{/snippet}
				</AreaChart>
			</Chart.Container>
		</Card.Content>
	</Card.Root>

	<div class={['grid grid-cols-1 gap-4', showTopClients && 'lg:grid-cols-2']}>
		<Card.Root>
			<Card.Header>
				<Card.Title>Users</Card.Title>
				<Card.Description>
					Running total of users · {windowLabel}
					{#if !app}
						(a user is counted once for each application they use)
					{/if}
				</Card.Description>
			</Card.Header>
			<Card.Content>
				<Chart.Container config={usersConfig} class="aspect-auto h-64 w-full">
					<AreaChart
						data={daily}
						x="date"
						xScale={scaleUtc()}
						series={[
							{
								key: 'totalUsers',
								label: usersConfig.totalUsers.label,
								color: usersConfig.totalUsers.color
							}
						]}
						props={{
							area: { curve: curveMonotoneX, 'fill-opacity': 0.3, line: { class: 'stroke-2' } },
							xAxis: { format: shortDate, ticks: Math.min(daily.length, 5) },
							yAxis: { format: (v: number) => number.format(v), ticks: wholeTicks }
						}}
					>
						{#snippet tooltip()}
							<Chart.Tooltip labelFormatter={longDate} />
						{/snippet}
					</AreaChart>
				</Chart.Container>
			</Card.Content>
		</Card.Root>

		{#if showTopClients}
			<Card.Root>
				<Card.Header>
					<Card.Title>Top applications</Card.Title>
					<Card.Description>
						Active users and authorizations per application · {windowLabel}
					</Card.Description>
				</Card.Header>
				<Card.Content>
					<Chart.Container config={clientsConfig} class="aspect-auto h-64 w-full">
						<BarChart
							data={stats.topClients}
							orientation="horizontal"
							y="name"
							yScale={scaleBand().padding(0.25)}
							seriesLayout="group"
							series={[
								{
									key: 'activeUsers',
									label: clientsConfig.activeUsers.label,
									color: clientsConfig.activeUsers.color
								},
								{
									key: 'authorizations',
									label: clientsConfig.authorizations.label,
									color: clientsConfig.authorizations.color
								}
							]}
							legend
							padding="auto"
							props={{
								bars: { radius: 4, strokeWidth: 0 },
								xAxis: { format: (v: number) => number.format(v), ticks: wholeTicks },
								yAxis: { format: appLabel }
							}}
						>
							{#snippet tooltip()}
								<Chart.Tooltip />
							{/snippet}
						</BarChart>
					</Chart.Container>
				</Card.Content>
			</Card.Root>
		{/if}
	</div>
</div>
