/**
 * The time window a stats page covers. Shared by the server (which parses it from the URL)
 * and the client (which renders the picker), so both agree on presets and limits.
 *
 * Days are whole UTC calendar days written as YYYY-MM-DD; `to` is inclusive.
 */

export const STAT_PRESETS = {
	'7d': { days: 7, label: '7 days' },
	'30d': { days: 30, label: '30 days' },
	'90d': { days: 90, label: '90 days' }
} as const;

export type StatPreset = keyof typeof STAT_PRESETS;

export const DEFAULT_PRESET: StatPreset = '30d';

/** Longest custom range, so a typo'd year can't ask Postgres for a 40-year daily series. */
export const MAX_CUSTOM_DAYS = 366;

export type StatWindow = {
	preset: StatPreset | 'custom';
	from: string;
	to: string;
	days: number;
};

const DAY_MS = 86_400_000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export const todayUtc = () => new Date().toISOString().slice(0, 10);

export function addDays(day: string, amount: number) {
	return new Date(Date.parse(`${day}T00:00:00Z`) + amount * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string) {
	return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

function isIsoDay(value: string | null): value is string {
	// Round-trip check rejects things like 2026-02-31 that Date would silently roll over.
	if (!value || !ISO_DAY.test(value)) return false;
	const time = Date.parse(`${value}T00:00:00Z`);
	return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

export function presetWindow(preset: StatPreset, today = todayUtc()): StatWindow {
	const { days } = STAT_PRESETS[preset];
	return { preset, from: addDays(today, -(days - 1)), to: today, days };
}

/**
 * Reads `?range=7d|30d|90d` or `?from=YYYY-MM-DD&to=YYYY-MM-DD`. A valid custom range wins;
 * anything malformed falls back to a preset instead of erroring.
 */
export function parseStatWindow(params: URLSearchParams, today = todayUtc()): StatWindow {
	let from = params.get('from');
	let to = params.get('to');

	if (isIsoDay(from) && isIsoDay(to)) {
		if (from > to) [from, to] = [to, from];
		if (to > today) to = today;

		if (from <= to) {
			if (daysBetween(from, to) + 1 > MAX_CUSTOM_DAYS) from = addDays(to, -(MAX_CUSTOM_DAYS - 1));
			return { preset: 'custom', from, to, days: daysBetween(from, to) + 1 };
		}
	}

	const range = params.get('range');
	return presetWindow(
		range && range in STAT_PRESETS ? (range as StatPreset) : DEFAULT_PRESET,
		today
	);
}
