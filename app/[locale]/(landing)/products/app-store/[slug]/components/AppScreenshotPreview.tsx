export function AppScreenshotPreview({ title, screenshot }: { title: string; screenshot?: string }) {
	if (!screenshot) {
		return null;
	}

	return (
		<div className='border-border border-hairline mt-8 overflow-hidden rounded-xl border bg-zinc-50 p-2'>
			{/* biome-ignore lint/performance/noImgElement: app screenshots are locally synced static assets with varying aspect ratios */}
			<img
				src={screenshot}
				alt={`${title} 应用界面截图`}
				className='max-h-140 w-full rounded-lg object-contain'
				loading='eager'
			/>
		</div>
	);
}
