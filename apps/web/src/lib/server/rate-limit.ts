type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

/** Drops expired buckets at most once a minute so the map can't grow without bound. */
function sweep(now: number) {
	if (now - lastSweep < 60_000) return;
	lastSweep = now;
	for (const [key, bucket] of buckets) {
		if (bucket.resetAt <= now) buckets.delete(key);
	}
}

/**
 * Fixed-window limiter kept in process memory (fine for a single instance; it resets on restart).
 * Counts one hit against `key` and reports whether it is still within `max` per `windowMs`.
 */
export function consume(
	key: string,
	max: number,
	windowMs: number
): { ok: true } | { ok: false; retryAfter: number } {
	const now = Date.now();
	sweep(now);

	let bucket = buckets.get(key);
	if (!bucket || bucket.resetAt <= now) {
		bucket = { count: 0, resetAt: now + windowMs };
		buckets.set(key, bucket);
	}

	bucket.count++;
	if (bucket.count > max) {
		return { ok: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
	}
	return { ok: true };
}

type Limit = { key: string; max: number; windowMs: number };

/** Applies several limits at once; returns the longest wait if any of them is exceeded. */
export function consumeAll(limits: Limit[]): { ok: true } | { ok: false; retryAfter: number } {
	let retryAfter = 0;
	for (const limit of limits) {
		const result = consume(limit.key, limit.max, limit.windowMs);
		if (!result.ok) retryAfter = Math.max(retryAfter, result.retryAfter);
	}
	return retryAfter > 0 ? { ok: false, retryAfter } : { ok: true };
}

export const tooManyAttempts = (retryAfter: number) =>
	`Too many attempts, try again in ${retryAfter} second${retryAfter === 1 ? '' : 's'}.`;
