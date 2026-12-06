import type { RawBitableRecord } from './feishu-client.ts';
import { extractBitableText } from './reconcile.ts';
import type { BlogViewDelta } from './sync-store.ts';

export const BLOG_VIEWS_THROTTLE_MS = 9 * 60 * 1000;
export const VIEWS_FLUSH_BATCH_SIZE = 1000;

export type ViewsFlushDeps = {
	snapshotDeltas: () => Promise<BlogViewDelta[]>;
	readRecords: () => Promise<RawBitableRecord[]>;
	batchUpdateRecords: (records: Array<{ record_id: string; fields: Record<string, unknown> }>) => Promise<void>;
	subtractDeltas: (items: readonly BlogViewDelta[]) => Promise<void>;
	batchSize?: number;
};

export async function flushBlogViews(deps: ViewsFlushDeps): Promise<{ flushed: number; failed: number }> {
	const deltas = await deps.snapshotDeltas();
	if (deltas.length === 0) {
		return { flushed: 0, failed: 0 };
	}

	const records = await deps.readRecords();
	const bySlug = new Map<string, { recordId: string; currentViews: number }>();
	for (const rec of records) {
		const slug = extractBitableText(rec.fields['Slug']);
		if (!slug) continue;
		const rawViews = rec.fields['浏览量'];
		const parsed =
			typeof rawViews === 'number' && Number.isFinite(rawViews)
				? Math.max(0, Math.floor(rawViews))
				: typeof rawViews === 'string' && rawViews.trim() && Number.isFinite(Number(rawViews))
					? Math.max(0, Math.floor(Number(rawViews)))
					: 0;
		bySlug.set(slug, { recordId: rec.record_id, currentViews: parsed });
	}

	const updates: Array<{ record_id: string; fields: Record<string, unknown> }> = [];
	const matched: BlogViewDelta[] = [];
	const unmatchedItems: BlogViewDelta[] = [];

	for (const item of deltas) {
		const target = bySlug.get(item.slug);
		if (!target) {
			unmatchedItems.push(item);
			continue;
		}
		matched.push(item);
		updates.push({
			record_id: target.recordId,
			fields: { 浏览量: target.currentViews + item.delta },
		});
	}

	const batchSize = Math.max(1, deps.batchSize ?? VIEWS_FLUSH_BATCH_SIZE);
	for (let offset = 0; offset < updates.length; offset += batchSize) {
		const chunkUpdates = updates.slice(offset, offset + batchSize);
		const chunkMatched = matched.slice(offset, offset + batchSize);
		await deps.batchUpdateRecords(chunkUpdates);
		await deps.subtractDeltas(chunkMatched);
	}

	// Only drain unmatched slugs when the listing is cross-validated: an empty listing may mean a
	// wrong/empty table or a truncated response without `total`, and if NOTHING matched, a live
	// slug may simply have been cleared/renamed — draining either case would permanently discard
	// pending views. Require at least one matched slug to vouch for the listing before draining;
	// otherwise retain the deltas (as `failed`) for a later flush.
	if (unmatchedItems.length > 0 && matched.length > 0 && records.length > 0) {
		await deps.subtractDeltas(unmatchedItems);
	}

	return { flushed: matched.length, failed: unmatchedItems.length };
}
