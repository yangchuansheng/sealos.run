export type VibegameInitialUser = {
	name: string | null;
	votedIds: string[];
	remainingVotes: number | null;
};

export type VibegameVoteSummaryLoader = (accountUid: string) => Promise<{ votedIds: string[]; remainingVotes: number }>;

export async function loadVibegameInitialUser(
	session: { uid: string; name: string | null } | null,
	loadSummary: VibegameVoteSummaryLoader,
): Promise<{ user: VibegameInitialUser | null; error: string | null }> {
	if (!session) return { user: null, error: null };
	try {
		const summary = await loadSummary(session.uid);
		return { user: { name: session.name, ...summary }, error: null };
	} catch (error) {
		console.error('[vibegame] initial vote summary failed', error);
		return {
			user: { name: session.name, votedIds: [], remainingVotes: null },
			error: '投票状态暂时无法读取，请稍后重试',
		};
	}
}
