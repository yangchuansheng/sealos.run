import { VIBEGAME_CATEGORIES } from '../../../../../libs/vibegame/types';

export type AwardTrackId = 'popularity' | 'creativity' | 'subsidy';

export const awardTracks: readonly { id: AwardTrackId; label: string }[] = [
	{ id: 'popularity', label: '人气试玩榜' },
	{ id: 'creativity', label: '官方创意评审奖' },
	{ id: 'subsidy', label: '零成本参赛补贴' },
];

export type AwardTier = {
	level: string;
	requirement: string;
	amount: string;
	top?: boolean;
};

export const awardTiersByTrack: Record<AwardTrackId, readonly AwardTier[]> = {
	popularity: [
		{
			level: '第 1 名 · 人气冠军',
			requirement: '广场头图推荐 + 官方试玩视频重点介绍',
			amount: '现金大奖（金额待公布）',
			top: true,
		},
		{
			level: '第 2 – 4 名 · 热门佳作',
			requirement: '综合人气榜前 4 名 + 官方试玩合集露脸',
			amount: '现金奖励（金额待公布）',
		},
		{
			level: '第 5 – 10 名 · 人气新星',
			requirement: '综合人气榜前 10 名 + 周边或算力礼包',
			amount: '周边或算力礼包',
		},
	],
	creativity: [
		{
			level: '最佳创意奖',
			requirement: '机制新鲜有记忆点 + 入选 B 站试玩视频',
			amount: '现金大奖（金额待公布）',
			top: true,
		},
		{
			level: '最离谱整活奖',
			requirement: '脑洞大开节目效果拉满 + 入选试玩视频',
			amount: '现金大奖（金额待公布）',
		},
		{
			level: '零代码萌新奖',
			requirement: '非专业开发者 AI 创作 · 入选官方试玩视频',
			amount: '现金大奖（金额待公布）',
		},
	],
	subsidy: [
		{
			level: '首次实名认证',
			requirement: '完成 Sealos 实名认证即领，用于部署游戏',
			amount: '¥10 算力',
		},
		{
			level: '有效参赛过审',
			requirement: 'Sealos 公网可玩且通过快审 · 补贴名额待公布',
			amount: '+¥10 算力',
			top: true,
		},
	],
};

export const contestFaqs: readonly { question: string; answer: string }[] = [
	{
		question: '完全不会写代码，也能参加吗？',
		answer: '完全可以。只要你能把脑洞说清楚，用 DeepSeek、Claude、Cursor、TRAE 等任意 AI 工具生成网页小游戏，再交给 Sealos 一句话部署上线就能参赛，评奖同样看重玩法和脑洞。',
	},
	{
		question: '¥20 算力补贴够游戏跑多久？会不会不知不觉扣费？',
		answer: '绝大多数 AI 网页游戏属于轻量静态站点或低负载应用，Sealos 按实际用量计费，不用时可随时一键暂停且停止计算扣费，¥20 足够你的小游戏在活动期间及后续很长一段时间免费在线运行。',
	},
	{
		question: '排行榜怎么计算？会不会有人刷票或挂机？',
		answer: '访客打开链接 3 秒即可直接试玩，无需注册；投票需登录 Sealos 账号，每名用户对同一作品限投 1 票、每日最多投 10 票；有效试玩仅统计前台真实交互满 60 秒的去重访客。结榜后留出 48 小时公示与人工核验期，异常数据将清零。',
	},
	{
		question: '什么样的作品能通过审核领补贴？',
		answer: '作品需部署在 Sealos 并提供可公开访问的公网 HTTPS 链接，在浏览器内即可直接游玩，具备基本完整的交互玩法（拒绝空白页、死链或未改动的纯示例模板）。',
	},
];

export const vibegameLinks = {
	download: '/',
	contestPeriod: '待公布',
	subsidyQuota: '待公布',
	creativitySlots: '待公布',
} as const;

export const GAME_CATEGORIES = ['全部', ...VIBEGAME_CATEGORIES] as const;
export type GameCategory = (typeof GAME_CATEGORIES)[number];

export const DAILY_VOTE_LIMIT = 10;
