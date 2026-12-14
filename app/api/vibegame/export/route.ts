import { authenticateBearerSecret } from '../../../../libs/blog/auth.ts';
import {
	exportVibegameRanking,
	type VibegameExportInput,
	type VibegameExportResult,
} from '../../../../libs/vibegame/export.ts';

export type VibegameExportRouteDeps = {
	secret?: string;
	exportRanking?: (input: VibegameExportInput) => Promise<VibegameExportResult>;
};

export async function handleVibegameExportRequest(
	request: Request,
	deps: VibegameExportRouteDeps = {},
): Promise<Response> {
	const noStore = { 'Cache-Control': 'no-store' };
	const secret = deps.secret ?? process.env['VIBEGAME_SYNC_SECRET'];
	if (!secret || Buffer.byteLength(secret.trim(), 'utf8') < 32) {
		return Response.json(
			{ status: 'unconfigured', missing: ['VIBEGAME_SYNC_SECRET'] },
			{ status: 503, headers: noStore },
		);
	}
	const auth = authenticateBearerSecret(request.headers.get('authorization'), secret);
	if (!auth.ok) {
		return Response.json({ error: 'unauthorized' }, { status: auth.status, headers: noStore });
	}

	const params = new URL(request.url).searchParams;
	const limitRaw = params.get('limit');
	const formatRaw = params.get('format');
	if (!limitRaw || !/^\d+$/.test(limitRaw) || (formatRaw !== 'csv' && formatRaw !== 'json')) {
		return Response.json({ error: 'invalid_request' }, { status: 400, headers: noStore });
	}
	const parsedLimit = Number(limitRaw);
	if (!Number.isSafeInteger(parsedLimit)) {
		return Response.json({ error: 'invalid_request' }, { status: 400, headers: noStore });
	}
	const input: VibegameExportInput = {
		limit: Math.min(15, Math.max(1, parsedLimit)),
		format: formatRaw,
	};
	try {
		const result = await (deps.exportRanking ?? exportVibegameRanking)(input);
		return new Response(result.body, {
			headers: { 'Content-Type': result.contentType, 'Cache-Control': 'no-store' },
		});
	} catch (error) {
		console.error('[vibegame] ranking export failed', error);
		return Response.json({ error: 'unavailable' }, { status: 503, headers: noStore });
	}
}

export async function GET(request: Request): Promise<Response> {
	return handleVibegameExportRequest(request);
}
