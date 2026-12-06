import { NextResponse } from 'next/server';
import type { PoolClient } from 'pg';
import { authenticateDraftKey } from '@/libs/blog/auth';
import {
	buildDraftBitableFields,
	parseAndValidateDraftForm,
	readBoundedMultipartFormData,
	replaceDraftDocxSafely,
} from '@/libs/blog/draft-helpers';
import { FeishuBlogClient, readBlogFeishuConfig } from '@/libs/blog/feishu-client';
import { drainBlogSync } from '@/libs/blog/sync';
import { readSyncState } from '@/libs/blog/sync-store';
import { getOptionalPool } from '@/libs/db/pool';

const RECORD_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export async function PUT(request: Request, context: { params: Promise<{ recordId: string }> }) {
	const auth = authenticateDraftKey(request.headers.get('authorization'), process.env['BLOG_DRAFT_KEYS']);
	if (!auth.ok) {
		return NextResponse.json(
			auth.status === 503 ? { status: 'unconfigured', missing: ['BLOG_DRAFT_KEYS'] } : { error: 'unauthorized' },
			{ status: auth.status },
		);
	}

	const pool = getOptionalPool('BLOG_DATABASE_URL');
	const feishuConfig = readBlogFeishuConfig();
	const missing: string[] = [];
	if (!pool) missing.push('BLOG_DATABASE_URL');
	if ('missing' in feishuConfig) missing.push(...feishuConfig.missing);
	if (missing.length > 0 || !pool || 'missing' in feishuConfig) {
		return NextResponse.json({ status: 'unconfigured', missing }, { status: 503 });
	}

	const { recordId: rawRecordId } = await context.params;
	const recordId = rawRecordId.trim();
	if (!RECORD_ID_PATTERN.test(recordId)) {
		return NextResponse.json({ error: 'invalid_record_id', message: 'recordId 格式非法' }, { status: 400 });
	}

	const bounded = await readBoundedMultipartFormData(request);
	if (!bounded.ok) {
		return NextResponse.json({ error: bounded.error, message: bounded.message }, { status: bounded.status });
	}

	const validated = await parseAndValidateDraftForm(bounded.formData);
	if (!validated.ok) {
		return NextResponse.json({ error: validated.error, message: validated.message }, { status: validated.status });
	}

	const { payload, category, compiled, images, cover } = validated.data;
	const feishu = new FeishuBlogClient(feishuConfig);
	let db: PoolClient | undefined;
	let destroy = false;
	let triggerSyncAfterUnlock = false;

	try {
		db = await pool.connect();
		const conn = db;
		const replaced = await replaceDraftDocxSafely({
			// Per-record advisory lock (spec §5.1: draft uploads must not occupy the global publish
			// lock) — only concurrent saves of the SAME record serialize; reconcile takes the same
			// per-record lock around its doc reads, so it can never observe a half-replaced document.
			tryLock: async () => {
				const res = await conn.query('select pg_try_advisory_lock(hashtext($1)) as locked', [recordId]);
				return Boolean(res.rows[0]?.locked);
			},
			unlock: async () => {
				try {
					await conn.query('select pg_advisory_unlock(hashtext($1))', [recordId]);
				} catch (error) {
					// Drop the pooled connection so PostgreSQL releases the session-scoped lock anyway;
					// the helper logs this without masking the operation's own outcome.
					destroy = true;
					throw error;
				}
			},
			getRecord: () => feishu.getBitableRecord(recordId),
			listAllRecords: () => feishu.listAllBitableRecords(),
			getWikiNodeDocId: (nodeToken) => feishu.getWikiNodeDocId(nodeToken),
			listDocxTopLevelChildIds: (docId) => feishu.listDocxTopLevelChildIds(docId),
			appendDocxDescendants: (docId, childrenId, descendants) =>
				feishu.appendDocxDescendants(docId, childrenId, descendants),
			uploadDocxImageAndBind: (docId, blockId, fileName, buffer, mimeType) =>
				feishu.uploadDocxImageAndBind(docId, blockId, fileName, buffer, mimeType),
			deleteDocxChildrenRange: (docId, startIndex, endIndex) =>
				feishu.deleteDocxChildrenRange(docId, startIndex, endIndex),
			uploadCover: () =>
				cover
					? feishu.uploadBitableCover(cover.fileName, cover.buffer, cover.mimeType)
					: Promise.resolve(undefined),
			updateRecord: (fields) => feishu.updateBitableRecord(recordId, fields, 3),
			recordId,
			slug: payload.slug,
			compiled,
			images,
			buildFields: ({ nodeToken, reviewUrl, coverToken, clearSyncNote }) =>
				buildDraftBitableFields({
					payload,
					categoryName: category.canonicalName,
					owner: auth.owner,
					nodeToken,
					reviewUrl,
					coverToken,
					includeDefaultDate: false,
					clearSyncNote,
				}),
		});

		if (!replaced.ok) {
			return NextResponse.json(
				{
					error: replaced.error,
					...(replaced.currentStatus !== undefined ? { currentStatus: replaced.currentStatus } : {}),
					...(replaced.existingRecordId !== undefined ? { existingRecordId: replaced.existingRecordId } : {}),
					message: replaced.message,
				},
				{ status: replaced.status },
			);
		}

		// Fire the pending-sync handoff only after a fully successful replacement so a failed save
		// can never immediately publish a half-rolled-back document.
		try {
			triggerSyncAfterUnlock = (await readSyncState(conn)).pendingSync;
		} catch (stateError) {
			console.warn('[blog] failed to check pending_sync after draft PUT', stateError);
		}

		return NextResponse.json(
			{
				ok: true,
				recordId,
				wikiNodeToken: replaced.nodeToken,
				docId: replaced.docId,
				reviewUrl: replaced.reviewUrl,
				status: payload.status,
			},
			{ status: 200 },
		);
	} catch (error) {
		destroy = true;
		console.error('[blog] failed to update draft', error);
		return NextResponse.json(
			{
				error: 'feishu_error',
				message: error instanceof Error ? error.message : '更新飞书草稿失败',
			},
			{ status: 502 },
		);
	} finally {
		db?.release(destroy);
		if (triggerSyncAfterUnlock) {
			void drainBlogSync({ scheduled: false }).catch((error) => {
				console.error('[blog] draft-PUT handoff sync failed', error);
			});
		}
	}
}
