import { lastDeliveredVibegameAlert, recordDeliveredVibegameAlert } from './alerts.ts';
import type { EmbedProbeResult } from './embed-probe.ts';
import type { ExistingVibegameMedia } from './media.ts';
import { type FeishuRecord, parseVibegameRecord, type VibegameAttachment } from './source-table.ts';
import {
	hideVibegameGames,
	listStoredVibegameGames,
	listVisibleVibegameGames,
	type Queryable,
	setVibegameCatalogKey,
	upsertVibegameGames,
	type VibegameGameUpsert,
} from './store.ts';
import { planVibegameSync } from './sync-plan.ts';
import type { VibegamePublicGame } from './types.ts';

export type VibegamePublicationServices = {
	readRecords: () => Promise<FeishuRecord[]>;
	storeMedia: (
		id: string,
		media: { cover: VibegameAttachment; gallery: VibegameAttachment[]; video?: VibegameAttachment },
		existing?: ExistingVibegameMedia,
	) => Promise<{ coverUrl: string; gallery: { token: string; url: string }[]; videoUrl: string }>;
	probe: (url: string) => Promise<EmbedProbeResult>;
	publish: (games: VibegamePublicGame[]) => Promise<string>;
	notify?: (message: string) => Promise<void>;
	now?: () => Date;
};

export type VibegamePublicationResult = (
	| { status: 'blocked' | 'failed'; reason: string }
	| {
			status: 'ok';
			listed: number;
			hidden: number;
			problems: { id: string; name: string; problem: string }[];
	  }
) & { alertFailed?: true };

const RECHECK_AFTER_MS = 6 * 60 * 60 * 1000;

export async function synchronizeVibegamePublication(
	db: Queryable,
	services: VibegamePublicationServices,
	{ force }: { force: boolean },
): Promise<VibegamePublicationResult> {
	const now = services.now ?? (() => new Date());
	let result: VibegamePublicationResult;
	try {
		result = await reconcile(db, services, force, now);
	} catch (error) {
		result = { status: 'failed', reason: errorMessage(error) };
	}
	await deliverAlert(db, services, result);
	return result;
}

async function reconcile(
	db: Queryable,
	services: VibegamePublicationServices,
	force: boolean,
	now: () => Date,
): Promise<VibegamePublicationResult> {
	const records = (await services.readRecords()).map((record) => parseVibegameRecord(record));
	const stored = await listStoredVibegameGames(db);
	const storedById = new Map(stored.map((game) => [game.id, game]));
	const plan = planVibegameSync(records, stored, { force });
	if (plan.blocked !== null) return { status: 'blocked', reason: plan.blocked };

	const problems = [...plan.problems];
	const parseProblemIds = new Set(problems.map((problem) => problem.id));
	const hides = new Set(plan.hides);
	const probeFailures = new Set<string>();
	const upserts: VibegameGameUpsert[] = [];

	for (const row of plan.upserts) {
		const existing = storedById.get(row.id);
		const checkedAt = existing?.embedCheckedAt ?? null;
		const shouldProbe =
			!existing ||
			existing.hidden ||
			!existing.embeddable ||
			existing.url !== row.url ||
			!checkedAt ||
			now().getTime() - checkedAt.getTime() >= RECHECK_AFTER_MS;
		let probe: { ok: boolean; reason?: string; checkedAt: string };
		if (shouldProbe) {
			try {
				probe = await services.probe(row.url);
			} catch {
				probe = { ok: false, reason: 'network_error', checkedAt: now().toISOString() };
			}
		} else if (existing?.embeddable && checkedAt) {
			probe = { ok: true, checkedAt: checkedAt.toISOString() };
		} else {
			probe = {
				ok: false,
				reason: existing?.embedCheckReason || '近期探针失败',
				checkedAt: checkedAt?.toISOString() ?? now().toISOString(),
			};
		}

		if (!probe.ok) {
			problems.push({ id: row.id, name: row.name, problem: `链接不可嵌入：${probe.reason ?? 'unknown'}` });
			hides.add(row.id);
			probeFailures.add(row.id);
			continue;
		}

		try {
			const media = await services.storeMedia(
				row.id,
				{
					cover: row.cover,
					gallery: row.gallery,
					video: row.video,
				},
				existing
					? {
							coverToken: existing.coverToken,
							coverUrl: existing.coverUrl,
							gallery: existing.gallery,
							videoToken: existing.videoToken,
							videoUrl: existing.videoUrl,
						}
					: undefined,
			);
			upserts.push({
				id: row.id,
				name: row.name,
				subtitle: row.subtitle,
				summary: row.summary,
				url: row.url,
				coverUrl: media.coverUrl,
				coverToken: row.cover.token,
				gallery: media.gallery,
				videoUrl: media.videoUrl,
				videoToken: row.video?.token ?? '',
				author: row.author,
				authorRole: row.authorRole,
				category: row.category,
				tags: row.tags,
				aiTools: row.aiTools,
				controlsHint: row.controlsHint,
				controls: row.controls,
				aboutParagraphs: row.aboutParagraphs,
				highlights: row.highlights,
				creatorNote: row.creatorNote,
				platforms: row.platforms,
				awardBadge: row.awardBadge,
				socialLinks: row.socialLinks,
				sortWeight: row.sortWeight,
				embeddable: true,
				embedCheckReason: '',
				embedCheckedAt: new Date(probe.checkedAt),
			});
		} catch (error) {
			problems.push({ id: row.id, name: row.name, problem: `媒体处理失败：${errorMessage(error)}` });
			hides.add(row.id);
		}
	}

	const visibleStored = stored.filter((game) => !game.hidden);
	const removed = visibleStored.filter((game) => hides.has(game.id)).length;
	const massRemoved = visibleStored.filter((game) => hides.has(game.id) && !parseProblemIds.has(game.id)).length;
	if (!force && massRemoved >= 3 && massRemoved > visibleStored.length / 2) {
		return { status: 'blocked', reason: `本轮将下架 ${visibleStored.length} 个作品中的 ${massRemoved} 个` };
	}

	const hideReason = problems.length
		? problems.map((problem) => problem.problem).join('；')
		: '飞书已取消上架或作品已移除';
	await db.query('begin');
	try {
		for (const game of upserts) await upsertVibegameGames(db, [game]);
		const otherHides = [...hides].filter((id) => !probeFailures.has(id));
		await hideVibegameGames(db, otherHides, hideReason, true);
		await hideVibegameGames(db, [...probeFailures], hideReason, false);
		const catalogKey = await services.publish(await listVisibleVibegameGames(db));
		await setVibegameCatalogKey(db, catalogKey);
		await db.query('commit');
	} catch (error) {
		await db.query('rollback');
		throw error;
	}

	return { status: 'ok', listed: upserts.length, hidden: removed, problems };
}

async function deliverAlert(
	db: Queryable,
	services: VibegamePublicationServices,
	result: VibegamePublicationResult,
): Promise<void> {
	if (!services.notify) return;
	const details =
		result.status === 'ok' && result.problems.length
			? result.problems.map(({ id, name, problem }) => `「${name || id}」${problem}`).join('；')
			: '';
	const key = result.status !== 'ok' ? `${result.status}:${result.reason}` : details ? `problems:${details}` : 'ok';
	const message =
		result.status !== 'ok'
			? `Vibe Game 同步${result.status === 'blocked' ? '已中止' : '失败'}，${result.reason}`
			: details
				? `Vibe Game 同步有 ${result.problems.length} 行需要检查：${details}`
				: 'Vibe Game 同步已恢复正常';
	try {
		if ((await lastDeliveredVibegameAlert(db)) !== key) {
			await services.notify(message);
			await recordDeliveredVibegameAlert(db, key);
		}
	} catch {
		result.alertFailed = true;
	}
}

function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}
