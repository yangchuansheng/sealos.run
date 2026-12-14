import {
	checkRateLimit,
	DEFAULT_OPPORTUNISTIC_PURGE_RATE,
	hashRateLimitKey,
	parseRateLimitSecret,
	purgeExpiredRateLimits,
	type Queryable,
} from '../db/rate-limit.ts';

export type RateLimitOutcome = 'allowed' | 'rate_limited' | 'unavailable';

export const SHOWCASE_RATE_LIMITS = {
	vote: { scope: 'showcase_vote', limit: 10, windowSeconds: 60 },
	vibegameVote: { scope: 'vibegame_vote', limit: 20, windowSeconds: 60 },
	vibegamePlaytest: { scope: 'vibegame_playtest', limit: 5, windowSeconds: 60 },
	phoneCode: { scope: 'showcase_phone_code', limit: 3, windowSeconds: 600 },
	phoneLogin: { scope: 'showcase_phone_login', limit: 10, windowSeconds: 600 },
} as const;

export async function enforcePgRateLimit(params: {
	db: Queryable | null;
	secret: string | undefined;
	scope: string;
	rawKey: string;
	limit: number;
	windowSeconds: number;
	random?: () => number;
	purgeProbability?: number;
}): Promise<RateLimitOutcome> {
	const parsedSecret = parseRateLimitSecret(params.secret);
	if (!params.db || !parsedSecret) {
		return 'unavailable';
	}
	const keyHash = hashRateLimitKey(parsedSecret, params.scope, params.rawKey);
	let result: { allowed: boolean; count: number };
	try {
		result = await checkRateLimit(params.db, {
			scope: params.scope,
			keyHash,
			limit: params.limit,
			windowSeconds: params.windowSeconds,
		});
	} catch (error) {
		console.error(`[rate-limit] PostgreSQL check failed for scope=${params.scope}`, error);
		return 'unavailable';
	}
	const random = params.random ?? Math.random;
	const purgeProbability = params.purgeProbability ?? DEFAULT_OPPORTUNISTIC_PURGE_RATE;
	if (random() < purgeProbability) {
		try {
			await purgeExpiredRateLimits(params.db);
		} catch (error) {
			console.warn(`[rate-limit] opportunistic cleanup failed for scope=${params.scope}`, error);
		}
	}
	return result.allowed ? 'allowed' : 'rate_limited';
}
