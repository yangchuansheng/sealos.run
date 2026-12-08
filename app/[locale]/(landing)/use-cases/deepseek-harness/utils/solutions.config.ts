import {
	ASTRBOT_BASIC_BJA_COST,
	ASTRBOT_BASIC_BJA_ESTIMATED_MONTHLY,
	calculateTierCost,
	type DafeiyuTierId,
} from '@/libs/pricing/deepseek-harness';
import { formatEstimatedMonthlyPrice } from '@/libs/pricing/payg-prices';

export type DafeiyuSolutionKey = 'astrbot' | 'dsh' | 'maibot';

export const SOLUTION_KEYS: readonly DafeiyuSolutionKey[] = ['astrbot', 'dsh', 'maibot'];

export interface TemplateGalleryItem {
	key: string;
	slug: string;
	name: string;
	initial: string;
	color: string;
	desc: string;
}

export interface ReplayTurnParam {
	k: string;
	v: string;
}

export interface ReplayMarkdownPart {
	type: 'markdown';
	text: string;
}

export interface ReplayDeploymentPart {
	type: 'deployment';
	id: string;
	label: string;
	complete: string;
	pending: string;
	time: string;
	url?: string;
	steps: readonly string[];
}

export interface ReplayActivityPart {
	type: 'activity';
	id: string;
	title: string;
	approveLabel?: string;
	approvedLabel?: string;
	steps: readonly string[];
}

export type ReplayPart = ReplayMarkdownPart | ReplayDeploymentPart | ReplayActivityPart;

export interface ReplayTurn {
	prompt: string;
	params?: readonly ReplayTurnParam[];
	work: string;
	time: string;
	parts: readonly ReplayPart[];
}

export interface SolutionPromptItem {
	label: string;
	text: string;
}

export interface DafeiyuSolutionConfig {
	key: DafeiyuSolutionKey;
	tierId: DafeiyuTierId;
	name: string;
	projectLabel: string;
	taskTitle: string;
	slug: string;
	initial: string;
	color: string;
	version: string;
	image: string;
	spec: string;
	monthlyBja: string;
	creditDaysBja: number;
	domain: string;
	planCard: {
		subtitle: string;
		paramKey: string;
		paramValue: string;
	};
	canvas: {
		primary: {
			name: string;
			image: string;
			initial: string;
			color: string;
			url?: string;
		};
		secondary: {
			trigger: string;
			name: string;
			image: string;
			initial: string;
			color: string;
			readyText: string;
		};
	};
	turns: readonly ReplayTurn[];
	prompts: readonly SolutionPromptItem[];
}

const astrbotBja = ASTRBOT_BASIC_BJA_COST;
const dshBja = calculateTierCost('dsh-standard', 'bja');
const maibotBja = calculateTierCost('maibot-companion', 'bja');

export const TEMPLATE_GALLERY: readonly TemplateGalleryItem[] = [
	{
		key: 'astrbot',
		slug: 'astrbot',
		name: 'astrbot',
		initial: 'A',
		color: '#2563eb',
		desc: '多平台聊天机器人框架，自带 WebUI、插件市场与持久化数据卷。',
	},
	{
		key: 'dsh',
		slug: 'deepseek-harness',
		name: 'deepseek-harness',
		initial: 'D',
		color: '#171717',
		desc: '原味大肥鱼云端工作台，内置认证代理与持久化存储。',
	},
	{
		key: 'maibot',
		slug: 'maibot',
		name: 'maibot',
		initial: 'M',
		color: '#7c3aed',
		desc: '多 Bot 工作区与群聊拟人记忆，预挂 2Gi 持久卷。',
	},
	{
		key: 'openclaw',
		slug: 'openclaw',
		name: 'openclaw',
		initial: 'O',
		color: '#0284c7',
		desc: '开源私人 AI Agent，支持持久化工作区与多渠道对话。',
	},
	{
		key: 'pg',
		slug: 'postgresql',
		name: 'postgresql',
		initial: 'P',
		color: '#0f766e',
		desc: '托管关系型数据库，支持内网直连与每日自动备份。',
	},
	{
		key: 'eaglercraft',
		slug: 'eaglercraft-server',
		name: 'eaglercraft-server',
		initial: 'E',
		color: '#16a34a',
		desc: '浏览器直连 MC 服务端，双语管理台与持久化世界。',
	},
] as const;

export const DAFEIYU_SOLUTIONS: Record<DafeiyuSolutionKey, DafeiyuSolutionConfig> = {
	astrbot: {
		key: 'astrbot',
		tierId: 'astrbot-basic',
		name: 'AstrBot',
		projectLabel: 'astrbot-x8k2',
		taskTitle: '部署模板 · AstrBot',
		slug: 'astrbot',
		initial: 'A',
		color: '#2563eb',
		version: 'v4.29.4',
		image: 'soulter/astrbot:v4.29.4',
		spec: '0.1C / 512Mi / 1Gi',
		monthlyBja: ASTRBOT_BASIC_BJA_ESTIMATED_MONTHLY,
		creditDaysBja: astrbotBja.creditCoverageDays,
		domain: 'https://astrbot-x8k2.sealosbja.site',
		planCard: {
			subtitle: 'AstrBot v4.29.4 · 含 1Gi 持久化磁盘与公网 HTTPS',
			paramKey: 'WEBUI_PASSWORD',
			paramValue: '已由平台自动生成安全口令',
		},
		canvas: {
			primary: {
				name: 'astrbot-x8k2',
				image: 'soulter/astrbot:v4.29.4',
				initial: 'A',
				color: '#2563eb',
				url: 'https://astrbot-x8k2.sealosbja.site',
			},
			secondary: {
				trigger: 'deploy2',
				name: 'dafeiyu-pg',
				image: 'postgres:16-alpine',
				initial: 'P',
				color: '#0f766e',
				readyText: '运行中 · 内网 :5432',
			},
		},
		turns: [
			{
				prompt: '模板部署 astrbot',
				params: [
					{ k: 'region', v: 'bja' },
					{ k: 'spec', v: '0.1C / 512Mi / 1Gi' },
				],
				work: '已工作 34 秒',
				time: '21:14',
				parts: [
					{
						type: 'deployment',
						id: 'deploy1',
						label: '模板部署 · astrbot-x8k2',
						complete: 'AstrBot 部署完成',
						pending: '正在部署 AstrBot',
						time: '34 秒',
						url: 'https://astrbot-x8k2.sealosbja.site',
						steps: [
							'模板 astrbot (v4.29.4) 已受理',
							'1Gi 持久化磁盘 /AstrBot/data 就绪',
							'服务 astrbot-x8k2 启动完成',
							'公网 HTTPS 地址可访问',
						],
					},
					{
						type: 'markdown',
						text: '部署完成。打开公网地址 → `服务提供商` 填入 Sealos AI 网关或 DeepSeek 官方 API Key 即可唤醒大肥鱼。',
					},
				],
			},
			{
				prompt: '在同画布挂一个轻量 PostgreSQL 记忆库，仅内网访问并开每日备份',
				work: '已工作 42 秒',
				time: '21:16',
				parts: [
					{
						type: 'activity',
						id: 'approve1',
						title: '确认部署',
						approveLabel: '允许部署',
						approvedLabel: '已允许',
						steps: [
							'新增 dafeiyu-pg · PostgreSQL 16',
							'仅同画布内网 :5432 互通 · 开启每日自动备份',
							'等待确认后开始部署',
						],
					},
					{
						type: 'deployment',
						id: 'deploy2',
						label: '追加数据库 · dafeiyu-pg',
						complete: 'PostgreSQL 已联通 AstrBot',
						pending: '正在创建数据库',
						time: '26 秒',
						steps: ['数据库 dafeiyu-pg 初始化完成', '内网连接串已就绪并开启每日备份'],
					},
					{
						type: 'markdown',
						text: '`dafeiyu-pg` 已上线并与 AstrBot 内网打通，长期人设与聊天记忆将自动持久化备份。',
					},
				],
			},
		],
		prompts: [
			{
				label: '配置消息平台与插件',
				text: '帮我查看当前 AstrBot 已安装插件与消息平台配置，指导我接入官方机器人通道并确认公网回调正常。',
			},
			{
				label: '挂载 PostgreSQL 记忆库',
				text: '帮我给当前项目挂载一个轻量 PostgreSQL 数据库（0.5C / 1Gi，仅内网访问）并开启每日自动备份，整理好连接串给我。',
			},
			{
				label: '查报错与配防风控冷却',
				text: '帮我查看最近 100 行容器日志，并在 AstrBot 里加上单次回复 20 秒冷却与 0:00–7:00 夜间免打扰。',
			},
		],
	},
	dsh: {
		key: 'dsh',
		tierId: 'dsh-standard',
		name: 'DeepSeek Harness',
		projectLabel: 'dsh-m4p9',
		taskTitle: '部署模板 · DSH',
		slug: 'deepseek-harness',
		initial: 'D',
		color: '#171717',
		version: 'v0.2.2-rc.5',
		image: 'deepseek-harness:v0.2.2-rc.5',
		spec: '0.3C / 1152Mi / 2Gi',
		monthlyBja: formatEstimatedMonthlyPrice(dshBja.monthlyTotal),
		creditDaysBja: dshBja.creditCoverageDays,
		domain: 'https://dsh-m4p9.sealosbja.site',
		planCard: {
			subtitle: 'DSH v0.2.2-rc.5 · 主服务 + 认证代理双节点',
			paramKey: 'AUTH_TOKEN',
			paramValue: '已由平台自动生成访问口令',
		},
		canvas: {
			primary: {
				name: 'deepseek-harness',
				image: 'deepseek-harness:v0.2.2-rc.5',
				initial: 'D',
				color: '#171717',
			},
			secondary: {
				trigger: 'deploy1',
				name: 'dsh-auth-proxy',
				image: 'nginx:alpine-auth',
				initial: 'P',
				color: '#16a34a',
				readyText: '运行中 · HTTPS 入口',
			},
		},
		turns: [
			{
				prompt: '模板部署 deepseek-harness',
				params: [
					{ k: 'region', v: 'bja' },
					{ k: 'spec', v: '0.3C / 1152Mi / 2Gi' },
				],
				work: '已工作 46 秒',
				time: '21:18',
				parts: [
					{
						type: 'deployment',
						id: 'deploy1',
						label: '模板部署 · deepseek-harness',
						complete: 'DeepSeek Harness 部署完成',
						pending: '正在部署双节点',
						time: '44 秒',
						url: 'https://dsh-m4p9.sealosbja.site',
						steps: [
							'模板 deepseek-harness 已受理',
							'2Gi 持久化目录就绪',
							'主服务与认证代理启动完成',
							'公网 HTTPS 工作台可访问',
						],
					},
					{
						type: 'markdown',
						text: '工作台已上线，访问口令已自动安全生成。浏览器打开链接填入 Sealos AI 网关或 DeepSeek 官方 Key 即可使用。',
					},
				],
			},
			{
				prompt: '装好 dsh-qqbot 插件，配 0:00–7:00 免打扰和 20 秒冷却',
				work: '已工作 29 秒',
				time: '21:20',
				parts: [
					{
						type: 'activity',
						id: 'approve1',
						title: '确认配置',
						approveLabel: '允许执行',
						approvedLabel: '已执行',
						steps: ['安装插件 dsh-qqbot', '写入 cooldownSec: 20 与 quietHours', '热重载生效'],
					},
					{
						type: 'markdown',
						text: '`dsh-qqbot` 与夜间休眠已生效，重启后配置保存在持久卷中不丢失。',
					},
				],
			},
		],
		prompts: [
			{
				label: '安装 dsh-qqbot + 免打扰',
				text: '帮我在当前 DeepSeek Harness 容器里安装 dsh-qqbot 插件，配置 20 秒防风控冷却与凌晨 0:00–7:00 免打扰并重载。',
			},
			{
				label: '重置工作台访问口令',
				text: '帮我重新生成一个 16 位随机访问口令更新到认证代理环境变量中，并滚动重启生效。',
			},
			{
				label: '升级到最新版本',
				text: '保留持久卷里的记忆和插件目录，帮我把 DeepSeek Harness 镜像升级到最新稳定版并确认启动正常。',
			},
		],
	},
	maibot: {
		key: 'maibot',
		tierId: 'maibot-companion',
		name: 'MaiBot',
		projectLabel: 'maibot-q9w1',
		taskTitle: '部署模板 · MaiBot',
		slug: 'maibot',
		initial: 'M',
		color: '#7c3aed',
		version: 'v1.4.5',
		image: 'sengokuhaku/maibot:v1.4.5',
		spec: '0.1C / 512Mi / 2Gi',
		monthlyBja: formatEstimatedMonthlyPrice(maibotBja.monthlyTotal),
		creditDaysBja: maibotBja.creditCoverageDays,
		domain: 'https://maibot-q9w1.sealosbja.site',
		planCard: {
			subtitle: 'MaiBot v1.4.5 · 多 Bot 工作区与 2Gi 持久记忆',
			paramKey: 'ADMIN_SECRET',
			paramValue: '已由平台自动生成管理密钥',
		},
		canvas: {
			primary: {
				name: 'maibot-q9w1',
				image: 'sengokuhaku/maibot:v1.4.5',
				initial: 'M',
				color: '#7c3aed',
				url: 'https://maibot-q9w1.sealosbja.site',
			},
			secondary: {
				trigger: 'approve1',
				name: 'maibot-agent-2',
				image: 'workspace · 共享 2Gi 持久卷',
				initial: '2',
				color: '#ec4899',
				readyText: '运行中 · 双人设并行',
			},
		},
		turns: [
			{
				prompt: '模板部署 maibot',
				params: [
					{ k: 'region', v: 'bja' },
					{ k: 'spec', v: '0.1C / 512Mi / 2Gi' },
				],
				work: '已工作 32 秒',
				time: '21:22',
				parts: [
					{
						type: 'deployment',
						id: 'deploy1',
						label: '模板部署 · maibot-q9w1',
						complete: 'MaiBot 部署完成',
						pending: '正在部署 MaiBot',
						time: '32 秒',
						url: 'https://maibot-q9w1.sealosbja.site',
						steps: [
							'模板 maibot (v1.4.5) 已受理',
							'2Gi 持久卷 /MaiMBot/host 就绪',
							'服务 maibot-q9w1 启动完成',
							'公网 HTTPS 控制台可访问',
						],
					},
					{
						type: 'markdown',
						text: 'MaiBot 已上线，对话记录与人设存在 2Gi 持久卷中，重启不失忆。',
					},
				],
			},
			{
				prompt: '再配第二个猫娘人设 Bot，共享同一套持久记忆目录',
				work: '已工作 24 秒',
				time: '21:24',
				parts: [
					{
						type: 'activity',
						id: 'approve1',
						title: '确认配置',
						approveLabel: '允许写入',
						approvedLabel: '已写入',
						steps: ['生成 bot-2 人设配置', '复用 2Gi 持久化记忆库', '热加载双工作区'],
					},
					{
						type: 'markdown',
						text: '双人设工作区已热加载完成，无需新增容器费用。',
					},
				],
			},
		],
		prompts: [
			{
				label: '新增第二套性格人设',
				text: '帮我在当前 MaiBot 持久卷里新增第二套群聊人设工作区，复用同一套记忆目录并热加载生效。',
			},
			{
				label: '配置冷却与夜间免打扰',
				text: '帮我在当前 MaiBot 配置里加上 20 秒回复冷却与凌晨 0:00–7:00 夜间免打扰，写入持久卷并热加载生效。',
			},
			{
				label: '备份聊天记忆',
				text: '帮我把 /MaiMBot/host 下的记忆库打包备份，并检查当前磁盘已用空间。',
			},
		],
	},
};

export const CHAR_MS = 16;
export const DEPLOY_STEP_MS = 560;
export const ACTIVITY_STEP_MS = 780;

export const INTRO_TIMINGS = {
	selectTemplate: 1300,
	planCardOpen: 1650,
	clickDeploy: 3650,
	end: 4100,
} as const;

export interface ScheduledPart {
	part: ReplayPart;
	start: number;
	end: number;
}

export interface ScheduledTurn {
	turn: ReplayTurn;
	start: number;
	responseStart: number;
	end: number;
	parts: ScheduledPart[];
}

export interface CursorStop {
	at: number;
	target: string;
	click: number;
	hide?: number;
}

export interface SolutionTimeline {
	turns: ScheduledTurn[];
	duration: number;
	stops: CursorStop[];
	approveTarget?: { id: string; start: number; end: number };
	partRanges: Record<string, { start: number; end: number }>;
}

export function buildSolutionTimeline(sol: DafeiyuSolutionConfig): SolutionTimeline {
	let cursor: number = INTRO_TIMINGS.end;
	const scheduledTurns: ScheduledTurn[] = [];
	const partRanges: Record<string, { start: number; end: number }> = {};
	let approveTarget: SolutionTimeline['approveTarget'];

	for (const turn of sol.turns) {
		const turnStart = cursor;
		const responseStart = turnStart + 380;
		cursor = responseStart;
		const scheduledParts: ScheduledPart[] = [];

		for (const part of turn.parts) {
			const start = cursor;
			if (part.type === 'markdown') {
				cursor += Array.from(part.text).length * CHAR_MS;
			} else if (part.type === 'deployment') {
				cursor += part.steps.length * DEPLOY_STEP_MS;
				partRanges[part.id] = { start, end: cursor };
			} else {
				cursor += part.steps.length * ACTIVITY_STEP_MS;
				partRanges[part.id] = { start, end: cursor };
				if (part.approveLabel && !approveTarget) {
					approveTarget = { id: part.id, start, end: cursor };
				}
			}
			scheduledParts.push({ part, start, end: cursor });
		}

		const end = cursor;
		cursor += 650;
		scheduledTurns.push({ turn, start: turnStart, responseStart, end, parts: scheduledParts });
	}

	const duration = Math.max(INTRO_TIMINGS.end + 1000, cursor - 650);

	const stops: CursorStop[] = [
		{
			at: 200,
			target: `tpl-${sol.key}`,
			click: INTRO_TIMINGS.selectTemplate,
			hide: INTRO_TIMINGS.planCardOpen,
		},
		{
			at: INTRO_TIMINGS.planCardOpen + 350,
			target: 'plan-deploy',
			click: INTRO_TIMINGS.clickDeploy,
			hide: INTRO_TIMINGS.end,
		},
	];

	if (approveTarget) {
		stops.push({
			at: approveTarget.start + 250,
			target: `approve-${approveTarget.id}`,
			click: approveTarget.end - 220,
			hide: approveTarget.end + 100,
		});
	}

	return {
		turns: scheduledTurns,
		duration,
		stops,
		approveTarget,
		partRanges,
	};
}
