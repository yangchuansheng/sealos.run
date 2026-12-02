export const APPSTORE_CATEGORY_META = [
	{ slug: 'all', labelKey: 'all' },
	{ slug: 'tool', labelKey: 'tool' },
	{ slug: 'ai', labelKey: 'ai' },
	{ slug: 'database', labelKey: 'database' },
	{ slug: 'low-code', labelKey: 'low-code' },
	{ slug: 'backend', labelKey: 'backend' },
	{ slug: 'dev-ops', labelKey: 'dev-ops' },
	{ slug: 'monitor', labelKey: 'monitor' },
	{ slug: 'game', labelKey: 'game' },
	{ slug: 'blog', labelKey: 'blog' },
	{ slug: 'storage', labelKey: 'storage' },
	{ slug: 'frontend', labelKey: 'frontend' },
] as const;

export const APPSTORE_CATEGORIES = APPSTORE_CATEGORY_META.map((item) => item.slug);

export const APPSTORE_CATEGORY_LABELS = {
	tool: '工具',
	ai: 'AI',
	database: '数据库',
	'low-code': '低代码',
	backend: '后端',
	'dev-ops': '运维',
	monitor: '监控',
	game: '游戏',
	blog: '博客',
	storage: '存储',
	frontend: '前端',
} as const satisfies Record<Exclude<(typeof APPSTORE_CATEGORY_META)[number]['slug'], 'all'>, string>;

export const APPSTORE_TREND_RANKS = [1, 2, 3, 4, 5] as const;
