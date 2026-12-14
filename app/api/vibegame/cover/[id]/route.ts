import { AwsClient } from 'aws4fetch';
import type { Pool } from 'pg';
import type { StorageConfig } from '../../../../../libs/showcase/covers.ts';
import {
	readVibegameCatalog,
	VibegameCatalogNotFoundError,
	VibegameUnavailableError,
} from '../../../../../libs/vibegame/catalog.ts';
import { loadVibegameStorageConfig } from '../../../../../libs/vibegame/config.ts';
import { getVibegamePool } from '../../../../../libs/vibegame/db.ts';
import { liveVibegameQueries } from '../../../../../libs/vibegame/queries.ts';
import { type Queryable, readVibegameCatalogKey } from '../../../../../libs/vibegame/store.ts';

export type VibegameCoverRouteDeps = {
	loadStorage?: typeof loadVibegameStorageConfig;
	readCatalog?: typeof readVibegameCatalog;
	getPool?: () => Pick<Pool, 'query'> | null;
	getCatalogKey?: (db: Queryable) => Promise<string>;
	fetch?: typeof fetch;
};

export async function handleVibegameCoverRequest(id: string, deps: VibegameCoverRouteDeps = {}): Promise<Response> {
	let storage: StorageConfig;
	try {
		storage = (deps.loadStorage ?? loadVibegameStorageConfig)();
	} catch (error) {
		console.error('[vibegame] cover storage config failed', error);
		return new Response(null, { status: 503 });
	}

	const pool = (deps.getPool ?? getVibegamePool)();
	if (!pool) return new Response(null, { status: 503 });
	let catalogKey: string;
	try {
		catalogKey = await (deps.getCatalogKey ?? readVibegameCatalogKey)(liveVibegameQueries(pool));
	} catch (error) {
		console.error('[vibegame] cover catalog pointer lookup failed', error);
		return new Response(null, { status: 503 });
	}

	let coverUrl: string;
	try {
		const games = await (deps.readCatalog ?? readVibegameCatalog)(
			{ s3PublicBaseUrl: storage.publicBaseUrl },
			catalogKey,
		);
		const game = games.find((item) => item.id === id);
		if (!game) return new Response(null, { status: 404 });
		coverUrl = game.coverUrl;
	} catch (error) {
		if (error instanceof VibegameCatalogNotFoundError) return new Response(null, { status: 404 });
		console.error('[vibegame] cover catalog lookup failed', error);
		return new Response(null, { status: 503 });
	}

	const key = coverKey(coverUrl, storage);
	if (!key) return new Response(null, { status: 404 });

	try {
		const client = new AwsClient({
			accessKeyId: storage.accessKey,
			secretAccessKey: storage.secretKey,
			service: 's3',
			region: 'us-east-1',
		});
		const signed = await client.sign(`${storage.endpoint}/${storage.bucket}/${key}`, { method: 'GET' });
		const response = await (deps.fetch ?? fetch)(signed.url, {
			headers: signed.headers,
			redirect: 'error',
			signal: AbortSignal.timeout(10_000),
		});
		if (!response.ok) return new Response(null, { status: 502 });
		return new Response(await response.arrayBuffer(), {
			headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=86400' },
		});
	} catch (error) {
		if (error instanceof VibegameUnavailableError) return new Response(null, { status: 503 });
		console.error('[vibegame] cover object read failed', error);
		return new Response(null, { status: 502 });
	}
}

function coverKey(coverUrl: string, storage: StorageConfig): string | null {
	try {
		const base = new URL(storage.publicBaseUrl);
		const cover = new URL(coverUrl);
		if (cover.origin !== base.origin) return null;
		const basePath = base.pathname.replace(/\/+$/, '');
		const prefix = `${basePath}/vibegame/covers/`;
		if (!cover.pathname.startsWith(prefix)) return null;
		const key = cover.pathname.slice(basePath.length + 1);
		return key || null;
	} catch {
		return null;
	}
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
	const { id } = await params;
	return handleVibegameCoverRequest(id);
}
