import { authenticateBearerSecret } from '../../../../libs/blog/auth.ts';
import { synchronizeVibegame, type VibegameSyncResult } from '../../../../libs/vibegame/sync.ts';

export type VibegameSyncRouteDeps = {
	secret?: string;
	synchronize?: (options: { force: boolean; scheduled?: boolean }) => Promise<VibegameSyncResult>;
};

export async function handleVibegameSyncRequest(request: Request, deps: VibegameSyncRouteDeps = {}): Promise<Response> {
	const secret = deps.secret ?? process.env['VIBEGAME_SYNC_SECRET'];
	if (!secret || Buffer.byteLength(secret.trim(), 'utf8') < 32) {
		return Response.json({ status: 'unconfigured', missing: ['VIBEGAME_SYNC_SECRET'] }, { status: 503 });
	}
	const auth = authenticateBearerSecret(request.headers.get('authorization'), secret);
	if (!auth.ok) {
		return Response.json({ error: 'unauthorized' }, { status: auth.status });
	}

	const result = await (deps.synchronize ?? synchronizeVibegame)({
		force: new URL(request.url).searchParams.get('force') === '1',
		scheduled: false,
	});
	const status = { ok: 200, skipped: 200, busy: 409, blocked: 409, failed: 502, unconfigured: 503 }[result.status];
	return Response.json(result, { status });
}

export async function POST(request: Request): Promise<Response> {
	return handleVibegameSyncRequest(request);
}
