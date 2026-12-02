export type SyncAppstoreAssetsResult = {
	sourceDir: string;
	targetDir: string;
	copiedCount: number;
	screenshotsCount: number;
	assetsCount: number;
	ogCount: number;
	skipped?: boolean;
	reason?: string;
};

export function syncAppstoreAssets(options?: {
	contentRoot?: string;
	publicRoot?: string;
}): Promise<SyncAppstoreAssetsResult>;

export function syncAppstoreIcons(options?: {
	contentRoot?: string;
	publicRoot?: string;
}): Promise<SyncAppstoreAssetsResult>;
