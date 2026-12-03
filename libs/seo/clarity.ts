export const CLARITY_PROJECT_ID_PATTERN = /^[A-Za-z0-9_-]{4,64}$/;

/**
 * Validate and trim a Microsoft Clarity project ID before passing it to the
 * browser tag loader.
 */
export function normalizeClarityProjectId(raw: string | undefined): string | undefined {
	const value = raw?.trim();
	if (!value || !CLARITY_PROJECT_ID_PATTERN.test(value)) {
		return undefined;
	}
	return value;
}

export function getClarityScriptUrl(projectId: string): string {
	return `https://www.clarity.ms/tag/${projectId}`;
}
