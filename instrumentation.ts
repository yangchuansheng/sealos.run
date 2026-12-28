export async function register() {
	if (process.env['NEXT_RUNTIME'] !== 'nodejs' || process.env['NODE_ENV'] !== 'production') {
		return;
	}

	if (process.env['SHOWCASE_SYNC_ENABLED'] === '1') {
		const { startShowcaseScheduler } = await import('./libs/showcase/scheduler.ts');
		startShowcaseScheduler();
	}

	if (process.env['VIBEGAME_SYNC_ENABLED'] === '1') {
		const { startVibegameScheduler } = await import('./libs/vibegame/scheduler.ts');
		startVibegameScheduler();
	}

	if (process.env['BLOG_SYNC_ENABLED'] === '1' || process.env['BLOG_VIEWS_SYNC_ENABLED'] === '1') {
		const { startBlogSchedulers } = await import('./libs/blog/scheduler.ts');
		startBlogSchedulers();
	}

	const { startMonitoringScheduler } = await import('./libs/monitoring/scheduler.ts');
	startMonitoringScheduler();
}
