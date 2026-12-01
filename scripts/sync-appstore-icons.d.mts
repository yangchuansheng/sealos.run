export function syncAppstoreIcons(options?: { contentRoot?: string; publicRoot?: string }): Promise<{
	sourceDir: string;
	targetDir: string;
	copiedCount: number;
	skipped?: boolean;
	reason?: string;
}>;
