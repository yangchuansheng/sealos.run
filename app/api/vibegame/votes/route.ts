import { cookies } from 'next/headers.js';
import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { isAllowedOrigin, parseAuthConfig, readSession, SESSION_COOKIE } from '../../../../libs/showcase/auth.ts';
import { enforcePgRateLimit, SHOWCASE_RATE_LIMITS } from '../../../../libs/showcase/rate-limit-guard.ts';
import { clientIp } from '../../../../libs/showcase/vote-request.ts';
import { getVibegamePool } from '../../../../libs/vibegame/db.ts';
import { liveVibegameQueries } from '../../../../libs/vibegame/queries.ts';
import { cancelVibegameVote, castVibegameVote } from '../../../../libs/vibegame/votes.ts';

const bodySchema = z.object({ gameId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/) });

type VotePool = Pick<Pool, 'connect' | 'query'>;
type VoteClient = PoolClient;

export type VibegameVoteRouteDeps = {
	votingDisabled?: boolean;
	parseConfig?: typeof parseAuthConfig;
	getPool?: () => VotePool | null;
	readSession?: typeof readSession;
	sessionCookie?: string;
	enforceRateLimit?: typeof enforcePgRateLimit;
	castVote?: typeof castVibegameVote;
	cancelVote?: typeof cancelVibegameVote;
	now?: () => number;
};

export async function handleVibegameVoteRequest(
	request: Request,
	method: 'POST' | 'DELETE',
	deps: VibegameVoteRouteDeps = {},
): Promise<Response> {
	const noStore = { 'Cache-Control': 'no-store' };
	if (deps.votingDisabled ?? process.env['VIBEGAME_VOTING_DISABLED'] === '1') {
		return Response.json({ error: 'voting_closed' }, { status: 403, headers: noStore });
	}
	const config = (deps.parseConfig ?? parseAuthConfig)(process.env);
	const pool = (deps.getPool ?? getVibegamePool)();
	if (!config || !pool) return Response.json({ error: 'unavailable' }, { status: 503, headers: noStore });
	if (!isAllowedOrigin(config, request.headers.get('origin'))) {
		return Response.json({ error: 'invalid_origin' }, { status: 403, headers: noStore });
	}
	const now = deps.now ?? Date.now;
	const accountUid = (deps.readSession ?? readSession)(deps.sessionCookie, config.secret, Math.floor(now() / 1000));
	if (!accountUid) return Response.json({ error: 'login_required' }, { status: 401, headers: noStore });
	const ip = clientIp(request.headers);
	if (!ip) return Response.json({ error: 'unavailable' }, { status: 503, headers: noStore });
	const limitOutcome = await (deps.enforceRateLimit ?? enforcePgRateLimit)({
		db: liveVibegameQueries(pool),
		secret: process.env['RATE_LIMIT_HASH_SECRET'],
		...SHOWCASE_RATE_LIMITS.vibegameVote,
		rawKey: ip,
	});
	if (limitOutcome === 'unavailable')
		return Response.json({ error: 'unavailable' }, { status: 503, headers: noStore });
	if (limitOutcome === 'rate_limited')
		return Response.json({ error: 'rate_limited' }, { status: 429, headers: noStore });

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return Response.json({ error: 'invalid_request' }, { status: 400, headers: noStore });
	}
	const parsed = bodySchema.safeParse(body);
	if (!parsed.success) return Response.json({ error: 'invalid_request' }, { status: 400, headers: noStore });

	let db: VoteClient | undefined;
	try {
		db = await pool.connect();
		const input = { accountUid, gameId: parsed.data.gameId, now: new Date(now()) };
		if (method === 'POST') {
			const result = await (deps.castVote ?? castVibegameVote)(db, input);
			if (result.status !== 'ok') {
				return Response.json(
					{ error: result.status },
					{ status: result.status === 'game_not_found' ? 404 : 409, headers: noStore },
				);
			}
			return Response.json(result.result, { headers: noStore });
		}
		const result = await (deps.cancelVote ?? cancelVibegameVote)(db, input);
		if (result.status !== 'ok')
			return Response.json({ error: 'game_not_found' }, { status: 404, headers: noStore });
		return Response.json(result.result, { headers: noStore });
	} catch (error) {
		console.error('[vibegame] vote request failed', error);
		db?.release(true);
		db = undefined;
		return Response.json({ error: 'unavailable' }, { status: 503, headers: noStore });
	} finally {
		db?.release();
	}
}

export async function POST(request: Request): Promise<Response> {
	return handleVibegameVoteRequest(request, 'POST', { sessionCookie: (await cookies()).get(SESSION_COOKIE)?.value });
}

export async function DELETE(request: Request): Promise<Response> {
	return handleVibegameVoteRequest(request, 'DELETE', {
		sessionCookie: (await cookies()).get(SESSION_COOKIE)?.value,
	});
}
