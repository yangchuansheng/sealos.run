import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { PoolClient } from 'pg';
import { isAllowedOrigin, parseAuthConfig, readSession, SESSION_COOKIE } from '@/libs/showcase/auth';
import { getShowcasePool } from '@/libs/showcase/db';
import { enforcePgRateLimit, SHOWCASE_RATE_LIMITS } from '@/libs/showcase/rate-limit-guard';
import { clientIp, parseVoteRequest } from '@/libs/showcase/vote-request';
import { cancelVote, castVote, liveVoteQueries } from '@/libs/showcase/votes';

export async function POST(request: Request) {
	const config = parseAuthConfig(process.env);
	const pool = getShowcasePool();
	if (!config || !pool) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
	if (!isAllowedOrigin(config, request.headers.get('origin'))) {
		return NextResponse.json({ error: 'invalid_origin' }, { status: 403 });
	}
	const voterId = readSession(
		(await cookies()).get(SESSION_COOKIE)?.value,
		config.secret,
		Math.floor(Date.now() / 1000),
	);
	if (!voterId) return NextResponse.json({ error: 'login_required' }, { status: 401 });
	const ip = clientIp(request.headers);
	if (!ip) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
	const limitOutcome = await enforcePgRateLimit({
		db: liveVoteQueries(pool),
		secret: process.env['RATE_LIMIT_HASH_SECRET'],
		...SHOWCASE_RATE_LIMITS.vote,
		rawKey: ip,
	});
	if (limitOutcome === 'unavailable') return NextResponse.json({ error: 'unavailable' }, { status: 503 });
	if (limitOutcome === 'rate_limited') return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
	}
	const vote = parseVoteRequest(body);
	if (!vote) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
	let db: PoolClient | undefined;
	try {
		db = await pool.connect();
		const result = await castVote(db, { projectId: vote.projectId, voterId });
		if (result.status === 'unknown_project') return NextResponse.json({ error: 'not_found' }, { status: 404 });
		if (result.status === 'daily_limit') {
			return NextResponse.json({ error: 'daily_limit', projectId: result.projectId }, { status: 409 });
		}
		return NextResponse.json({ projectId: vote.projectId, votes: result.votes });
	} catch (error) {
		console.error('[showcase] failed to record vote', error);
		db?.release(true);
		db = undefined;
		return NextResponse.json({ error: 'unavailable' }, { status: 503 });
	} finally {
		db?.release();
	}
}

export async function DELETE(request: Request) {
	const config = parseAuthConfig(process.env);
	const pool = getShowcasePool();
	if (!config || !pool) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
	if (!isAllowedOrigin(config, request.headers.get('origin'))) {
		return NextResponse.json({ error: 'invalid_origin' }, { status: 403 });
	}
	const voterId = readSession(
		(await cookies()).get(SESSION_COOKIE)?.value,
		config.secret,
		Math.floor(Date.now() / 1000),
	);
	if (!voterId) return NextResponse.json({ error: 'login_required' }, { status: 401 });
	const ip = clientIp(request.headers);
	if (!ip) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
	const limitOutcome = await enforcePgRateLimit({
		db: liveVoteQueries(pool),
		secret: process.env['RATE_LIMIT_HASH_SECRET'],
		...SHOWCASE_RATE_LIMITS.vote,
		rawKey: ip,
	});
	if (limitOutcome === 'unavailable') return NextResponse.json({ error: 'unavailable' }, { status: 503 });
	if (limitOutcome === 'rate_limited') return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

	let db: PoolClient | undefined;
	try {
		db = await pool.connect();
		const result = await cancelVote(db, { voterId });
		if (result.status === 'no_vote') return NextResponse.json({ error: 'no_vote' }, { status: 404 });
		return NextResponse.json({ projectId: result.projectId });
	} catch (error) {
		console.error('[showcase] failed to cancel vote', error);
		db?.release(true);
		db = undefined;
		return NextResponse.json({ error: 'unavailable' }, { status: 503 });
	} finally {
		db?.release();
	}
}
