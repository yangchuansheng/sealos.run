import type { ParsedVibegameRecord, VibegameSourceRow } from './source-table.ts';

export type VibegameSyncPlan =
	| { blocked: string }
	| {
			blocked: null;
			upserts: VibegameSourceRow[];
			hides: string[];
			deletes: string[];
			problems: { id: string; name: string; problem: string }[];
	  };

/** Feishu is the source of truth, but a bad partial read must never wipe the plaza. */
export function planVibegameSync(
	records: readonly ParsedVibegameRecord[],
	stored: readonly { id: string; hidden: boolean }[],
	{ force }: { force: boolean },
): VibegameSyncPlan {
	if (records.length === 0 && !force) return { blocked: '飞书表格返回 0 行' };

	const byId = new Map(records.map((record) => [record.id, record]));
	const parseProblemIds = new Set(
		records.flatMap((record) => (record.listed && 'problem' in record ? [record.id] : [])),
	);
	const visible = stored.filter((game) => !game.hidden);
	const hides = visible
		.filter((game) => {
			const record = byId.get(game.id);
			return !record || !record.listed || 'problem' in record;
		})
		.map((game) => game.id);
	const massHides = hides.filter((id) => !parseProblemIds.has(id));
	if (!force && massHides.length >= 3 && massHides.length > visible.length / 2) {
		return { blocked: `本轮将下架 ${visible.length} 个作品中的 ${massHides.length} 个` };
	}

	return {
		blocked: null,
		upserts: records.flatMap((record) => (record.listed && 'row' in record ? [record.row] : [])),
		hides,
		deletes: [],
		problems: records.flatMap((record) =>
			record.listed && 'problem' in record ? [{ id: record.id, name: record.name, problem: record.problem }] : [],
		),
	};
}
