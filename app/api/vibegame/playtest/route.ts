import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { parseRateLimitSecret } from '../../../../libs/db/rate-limit.ts';
import { enforcePgRateLimit, SHOWCASE_RATE_LIMITS } from '../../../../libs/showcase/rate-limit-guard.ts';
import { clientIp } from '../../../../libs/showcase/vote-request.ts';
import { isVibegamePlayEnabled, loadVibegamePlaytestOrigins } from '../../../../libs/vibegame/config.ts';
import { getVibegamePool } from '../../../../libs/vibegame/db.ts';
import { recordVibegamePlaytest, VibegameGameNotFoundError } from '../../../../libs/vibegame/playtest.ts';
import { verifyVibegamePlaytestToken } from '../../../../libs/vibegame/playtest-token.ts';
import { liveVibegameQueries } from '../../../../libs/vibegame/queries.ts';

const bodySchema = z.object({
	gameId: z.string().regex(/^[A-Za-z0-9]{1,64}$/),
	clientHash: z.string().regex(/^[0-9a-f]{64}$/),
	playtestToken: z.string().min(1).max(512),
});

type PlaytestPool = Pick<Pool, 'connect' | 'query'>;

export type VibegamePlaytestRouteDeps = {
	playEnabled?: boolean;
	secret?: string;
	allowedOrigins?: readonly string[];
	getPool?: () => PlaytestPool | null;
	enforceRateLimit?: typeof enforcePgRateLimit;
	recordPlaytest?: typeof recordVibegamePlaytest;
	now?: () => number;
};

export async function handleVibegamePlaytestRequest(
	request: Request,
	deps: VibegamePlaytestRouteDeps = {},
): Promise<Response> {
	const noStore = { 'Cache-Control': 'no-store' };
	if (!(deps.playEnabled ?? isVibegamePlayEnabled())) {
		return Response.json({ error: 'play_disabled' }, { status: 403, headers: noStore });
	}
	const pool = (deps.getPool ?? getVibegamePool)();
	if (!pool) return Response.json({ error: 'unavailable' }, { status: 503, headers: noStore });
	const allowedOrigins = deps.allowedOrigins ?? loadVibegamePlaytestOrigins(process.env);
	if (!allowedOrigins.includes(request.headers.get('origin') ?? '')) {
		return Response.json({ error: 'invalid_origin' }, { status: 403, headers: noStore });
	}
	const ip = clientIp(request.headers);
	if (!ip) return Response.json({ error: 'unavailable' }, { status: 503, headers: noStore });
	const secret = parseRateLimitSecret(deps.secret ?? process.env['RATE_LIMIT_HASH_SECRET']);
	if (!secret) return Response.json({ error: 'unavailable' }, { status: 503, headers: noStore });
	const now = deps.now ?? Date.now;
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return Response.json({ error: 'invalid_request' }, { status: 400, headers: noStore });
	}
	const parsed = bodySchema.safeParse(body);
	if (!parsed.success) return Response.json({ error: 'invalid_request' }, { status: 400, headers: noStore });
	const playtest = verifyVibegamePlaytestToken(secret, parsed.data.playtestToken, now());
	if (!playtest || playtest.gameId !== parsed.data.gameId) {
		return Response.json({ error: 'invalid_playtest_token' }, { status: 400, headers: noStore });
	}
	const activeSeconds = Math.floor(now() / 1000) - playtest.issuedAt;
	if (!Number.isInteger(activeSeconds) || activeSeconds < 60 || activeSeconds > 86400) {
		return Response.json({ error: 'playtest_too_short' }, { status: 409, headers: noStore });
	}
	const limitOutcome = await (deps.enforceRateLimit ?? enforcePgRateLimit)({
		db: liveVibegameQueries(pool),
		secret,
		...SHOWCASE_RATE_LIMITS.vibegamePlaytest,
		rawKey: ip,
	});
	if (limitOutcome === 'unavailable')
		return Response.json({ error: 'unavailable' }, { status: 503, headers: noStore });
	if (limitOutcome === 'rate_limited')
		return Response.json({ error: 'rate_limited' }, { status: 429, headers: noStore });

	let db: PoolClient | undefined;
	try {
		db = await pool.connect();
		const result = await (deps.recordPlaytest ?? recordVibegamePlaytest)(db, {
			gameId: parsed.data.gameId,
			ip,
			clientHash: parsed.data.clientHash,
			activeSeconds,
			secret,
			now: new Date(now()),
		});
		return Response.json(result, { headers: noStore });
	} catch (error) {
		if (error instanceof VibegameGameNotFoundError) {
			return Response.json({ error: 'game_not_found' }, { status: 404, headers: noStore });
		}
		console.error('[vibegame] playtest request failed', error);
		db?.release(true);
		db = undefined;
		return Response.json({ error: 'unavailable' }, { status: 503, headers: noStore });
	} finally {
		db?.release();
	}
}

export async function POST(request: Request): Promise<Response> {
	return handleVibegamePlaytestRequest(request);
}
