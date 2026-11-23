import type { VoteSnapshot } from './ranking';
import { parseVoteRequest } from './vote-request.ts';

export type ReturnFocus = {
	/** The work to scroll to, when this page lists it. */
	highlightId: string | null;
	/** Whether the hook may cast the stored vote now. */
	castVote: boolean;
	/** Whether the hook may drop the stored vote. */
	clearStoredVote: boolean;
};

/**
 * What a showcase page that just rendered should do with the visitor's stored
 * vote intent: cast and highlight it when the account is ready, keep it for a
 * retry after a failed sign-in, and drop it once voting is closed or the
 * allowance is spent. `stored` must be the parsed sessionStorage payload (the
 * output of the hook's `readPendingVote`); the id is re-validated here.
 */
export function returnFocus(
	account: VoteSnapshot['account'],
	listedIds: readonly string[] | undefined,
	stored: { projectId: string } | null,
): ReturnFocus {
	const project = stored === null ? null : parseVoteRequest(stored);
	if (account === 'ready') {
		if (project === null) return { highlightId: null, castVote: false, clearStoredVote: false };
		const listed = listedIds?.includes(project.projectId) ?? false;
		return { highlightId: listed ? project.projectId : null, castVote: true, clearStoredVote: true };
	}
	if (account === 'anonymous') {
		return { highlightId: null, castVote: false, clearStoredVote: false };
	}
	return { highlightId: null, castVote: false, clearStoredVote: true };
}
