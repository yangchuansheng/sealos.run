export type SkillsAgentIconKey =
	| 'codex'
	| 'claude'
	| 'cursor'
	| 'antigravity'
	| 'workbuddy'
	| 'codebuddy'
	| 'zcode'
	| 'kimi'
	| 'trae'
	| 'opencode'
	| 'windsurf'
	| 'gemini'
	| 'copilot'
	| 'openclaw'
	| 'qwen'
	| 'qoder';

export type SkillsAgentPromptExample = {
	title: string;
	prompt: string;
	outcome: string;
};

export type SkillsAgentWorkflowStep = {
	command: string;
	output: string;
};

export type SkillsAgentFaq = {
	question: string;
	answer: string;
};

export type SkillsAgentEntry = {
	slug: string;
	name: string;
	mark: string;
	iconKey: SkillsAgentIconKey;
	color: string;
	shortDescription: string;
	category: string;
	integrationMode: 'auto' | 'generic-skills';
	integrationBadge: string;
	lastModified: string;
	seo: {
		title: string;
		description: string;
		keywords: ReadonlyArray<string>;
	};
	hero: {
		headline: string;
		lead: string;
		highlights: ReadonlyArray<string>;
	};
	setup: {
		summary: string;
		steps: ReadonlyArray<{
			number: string;
			title: string;
			description: string;
		}>;
		verifyTip: string;
	};
	workflow: {
		request: string;
		steps: ReadonlyArray<SkillsAgentWorkflowStep>;
		resultLabel: string;
		result: string;
		resultDetail: string;
	};
	prompts: ReadonlyArray<SkillsAgentPromptExample>;
	faqs: ReadonlyArray<SkillsAgentFaq>;
};

export const SKILLS_HUB_PATH = '/skills';
export const SKILLS_DOWNLOADS_BASE_HREF = '/downloads';

export function getSkillsAgentPath(slug: string): string {
	return `${SKILLS_HUB_PATH}/${slug}`;
}

export function getSkillsDownloadHref(fromPath: string): string {
	return `${SKILLS_DOWNLOADS_BASE_HREF}?from=${fromPath}`;
}

export const SKILLS_AGENT_ENTRIES: ReadonlyArray<SkillsAgentEntry> = [
	{
		slug: 'qoder',
		name: 'Qoder',
		mark: 'QD',
		iconKey: 'qoder',
		color: '#16a085',
		shortDescription: '智能编码平台',
		category: '智能编码平台',
		integrationMode: 'auto',
		integrationBadge: 'Sealos 客户端自动识别配置',
		lastModified: '2026-12-15T00:00:00Z',
		seo: {
			title: 'Qoder 连接 Sealos：智能编码平台直接交付云端服务 | Sealos Skills',
			description:
				'安装并打开 Sealos 客户端后，自动为 Qoder 配置 Sealos Skill 与 sealos-cli，无需配置 MCP，从需求编写到云端部署、数据库配置和日志运维一站完成',
			keywords: ['Qoder 部署', 'Qoder Sealos', 'Qoder Skills', 'sealos-cli', '智能编码平台部署'],
		},
		hero: {
			headline: '让 Qoder 直接把项目交付到 Sealos 云端',
			lead: '安装并打开 Sealos 客户端后，自动为 Qoder 配好 Sealos Skill 与 sealos-cli，无需配置 MCP 或手写部署脚本，用自然语言完成上线与持续运维',
			highlights: [
				'自动识别本机 Qoder 工具入口',
				'统一 CLI 覆盖部署、数据库与存储',
				'删除资源前必须经过人工确认',
			],
		},
		setup: {
			summary: '让 Qoder 在完成编码与重构之后，顺畅衔接云端部署与线上验证',
			steps: [
				{
					number: '01',
					title: '安装并打开 Sealos 客户端',
					description: '安装最新版 Sealos 客户端并登录账号，确认目标工作区已选中',
				},
				{
					number: '02',
					title: '确认 Sealos Skill 默认开启',
					description:
						'在「设置 → 连接 → 外部 Agent → Sealos Skill」可查看状态，默认自动为已安装的 Qoder 配好 Skill 与 CLI',
				},
				{
					number: '03',
					title: '在 Qoder 中开启新任务会话',
					description: '打开当前项目并新建对话，确保加载最新的用户级 Sealos Skill',
				},
				{
					number: '04',
					title: '下达上线、加库或排查任务',
					description: '直接告诉 Qoder 你的云端目标，它会调用 sealos-cli 完成操作并返回结果',
				},
			],
			verifyTip: '在 Qoder 中让它检查当前项目的 Sealos 部署准备情况，即可确认已正确识别 Skill',
		},
		workflow: {
			request: '把当前应用部署到 Sealos，并给它创建一个私有对象存储桶',
			steps: [
				{ command: 'sealos-cli project inspect --json', output: 'Web application · build config detected' },
				{ command: 'sealos-cli skills guide first-deploy', output: 'Storage & runtime preflight passed' },
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'App & private bucket deployed · credentials injected',
				},
			],
			resultLabel: '应用与存储已就绪',
			result: 'https://my-app.sealos.run',
			resultDetail: '公网地址、私有对象存储桶与运行状态已全部验证通过',
		},
		prompts: [
			{
				title: '完成编码后直接上线',
				prompt: '把这个项目部署到 Sealos，并给我可访问的公网地址',
				outcome: '自动完成构建、部署和健康检查验证',
			},
			{
				title: '添加私有对象存储',
				prompt: '给当前应用创建一个 Sealos 私有存储桶，注入凭据并验证上传和读取',
				outcome: '私有存储路径可用且凭据按规范受保护',
			},
			{
				title: '持续迭代与排障',
				prompt: '检查 my-app 在 Sealos 的日志和状态，确认刚才发布的改动运行正常',
				outcome: '实时核验容器日志与工作负载健康状态',
			},
		],
		faqs: [
			{
				question: 'Qoder 连接 Sealos 需要额外安装 MCP 插件吗',
				answer: '不需要，Sealos 客户端会自动完成用户级 Sealos Skill 与 sealos-cli 配置，不要求手动配置 MCP',
			},
			{
				question: '如果我的电脑同时装了 Qoder、Cursor 和 Codex 会冲突吗',
				answer: '不会冲突，Sealos 客户端会为已安装的多个兼容工具配置同一套受管 Skill 与 CLI 入口，且共享统一的安全护栏',
			},
			{
				question: '如何确认当前 Qoder 会话正在操作哪个 Sealos 工作区',
				answer: '默认操作 Sealos 客户端当前选中的工作区，也可以让 Qoder 通过 sealos-cli 查询当前工作区资源或使用 --workspace 指定目标',
			},
		],
	},
	{
		slug: 'trae',
		name: 'Trae',
		mark: 'TR',
		iconKey: 'trae',
		color: '#00c48c',
		shortDescription: '字节跳动 AI 原生 IDE',
		category: 'AI 原生 IDE',
		integrationMode: 'auto',
		integrationBadge: 'Sealos 客户端自动识别配置',
		lastModified: '2026-12-15T00:00:00Z',
		seo: {
			title: 'Trae 连接 Sealos：AI 原生 IDE 直接部署与运维应用 | Sealos Skills',
			description:
				'安装并打开 Sealos 客户端后，自动为字节跳动 Trae（国际版与国内版）配置 Sealos Skill 与 sealos-cli，无需配置 MCP，写完代码直接上线、建库和查日志',
			keywords: ['Trae 部署', 'Trae Sealos', 'Trae Skills', '字节 Trae 部署', 'sealos-cli'],
		},
		hero: {
			headline: '在 Trae 里完成开发，直接一键交付到 Sealos 云端',
			lead: '安装并打开 Sealos 客户端后，自动为 Trae（含国内版与国际版）配好 Sealos Skill 与 sealos-cli，无需配置 MCP，在编辑器对话里即可部署项目、配置数据库和排查日志',
			highlights: ['同时支持 Trae 与 Trae CN', '自动写入用户级 Skill 与 CLI', '复用 Sealos 客户端授权与安全护栏'],
		},
		setup: {
			summary: '保留熟悉的 Trae 开发体验，四步即可打通本地代码到 Sealos 云端的自动交付',
			steps: [
				{
					number: '01',
					title: '安装并登录 Sealos 客户端',
					description: '打开最新版 Sealos 客户端并登录账号，选择目标工作区',
				},
				{
					number: '02',
					title: '确认 Sealos Skill 已开启',
					description:
						'在「设置 → 连接 → 外部 Agent → Sealos Skill」中默认开启，自动识别本机 Trae 与 Trae CN',
				},
				{
					number: '03',
					title: '在 Trae 中开启新 Builder 会话',
					description: '打开当前项目并新建对话，确保加载最新用户级 Sealos Skill',
				},
				{
					number: '04',
					title: '直接发出部署与排障指令',
					description: '告诉 Trae 上线项目、创建数据库或查日志，由它通过 sealos-cli 自动执行并验证',
				},
			],
			verifyTip: '在 Trae 对话中输入「检查这个项目部署到 Sealos 的配置」，即可确认 Skill 已正确加载',
		},
		workflow: {
			request: '把这个前后端项目部署到 Sealos，给我线上预览地址并检查服务健康',
			steps: [
				{ command: 'sealos-cli project inspect --json', output: 'Monorepo · web & api services detected' },
				{ command: 'sealos-cli skills guide first-deploy', output: 'Build & port exposure preflight ready' },
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'Rollout complete · HTTPS endpoint active',
				},
			],
			resultLabel: '线上服务已就绪',
			result: 'https://my-app.sealos.run',
			resultDetail: '公网地址与实时运行状态已直接返回 Trae 会话',
		},
		prompts: [
			{
				title: '编辑器内直接部署上线',
				prompt: '把当前 Trae 打开的项目部署到 Sealos，并把访问地址发给我',
				outcome: '自动完成环境检测、构建上线与公网验证',
			},
			{
				title: '自动创建并连接数据库',
				prompt: '给当前应用新增一个 MySQL 数据库，自动注入连接配置并验证可用',
				outcome: '托管 MySQL 就绪且连接信息安全注入应用环境',
			},
			{
				title: '查看容器日志定位报错',
				prompt: '查看 my-app 在 Sealos 上的最近日志，定位接口报错原因并修复',
				outcome: '线上日志与本地源码联动排查，修复后一键滚动更新',
			},
		],
		faqs: [
			{
				question: 'Trae 国内版和国际版都支持自动配置吗',
				answer: '都支持，Sealos 客户端同时识别 Trae 与 Trae CN 的用户级入口，已安装的版本会自动配置，未安装的不会创建空配置',
			},
			{
				question: '需要在 Trae 里手动配置 MCP Server 吗',
				answer: '不需要，Sealos Skill 与 sealos-cli 开箱即用，不依赖手动维护 MCP 配置',
			},
			{
				question: '如何在 Trae 里把测试版和正式版分开部署',
				answer: '默认操作 Sealos 客户端当前工作区，也可以让 Trae 在命令中通过 --workspace 指定测试工作区隔离环境',
			},
		],
	},
	{
		slug: 'workbuddy',
		name: 'WorkBuddy',
		mark: 'WB',
		iconKey: 'workbuddy',
		color: '#171717',
		shortDescription: '腾讯职场与协作 AI Agent',
		category: '办公与协作 AI Agent',
		integrationMode: 'auto',
		integrationBadge: 'Sealos 客户端自动识别配置',
		lastModified: '2026-12-15T00:00:00Z',
		seo: {
			title: 'WorkBuddy 连接 Sealos：一句话部署轻应用与内部工具 | Sealos Skills',
			description:
				'安装并打开 Sealos 客户端后，自动为腾讯 WorkBuddy 配置 Sealos Skill 与 sealos-cli，无需配置 MCP，直接用自然语言部署轻应用、看板和业务工具并分享公网链接',
			keywords: ['WorkBuddy 部署', 'WorkBuddy Sealos', 'WorkBuddy Skills', '腾讯 WorkBuddy', 'sealos-cli'],
		},
		hero: {
			headline: '让 WorkBuddy 做完页面和工具，直接发成线上链接',
			lead: '安装并打开 Sealos 客户端后，自动为 WorkBuddy 配好 Sealos Skill 与 sealos-cli，无需配置 MCP 或懂运维，做完数据看板、表单工具或轻应用就能一句话上线分享',
			highlights: ['自动识别本机 WorkBuddy 环境', '无需懂服务器和 YAML', '删除操作必须经 Sealos 客户端确认'],
		},
		setup: {
			summary: '不需要懂容器或命令行，安装并打开 Sealos 客户端即可让 WorkBuddy 拥有一键上线能力',
			steps: [
				{
					number: '01',
					title: '安装并登录 Sealos 客户端',
					description: '下载最新版 Sealos 客户端并完成登录，确认你的目标工作区可用',
				},
				{
					number: '02',
					title: '确认 Sealos Skill 处于开启状态',
					description:
						'在「设置 → 连接 → 外部 Agent → Sealos Skill」中默认开启，自动为已安装的 WorkBuddy 配好 Skill 与 CLI',
				},
				{
					number: '03',
					title: '在 WorkBuddy 中开启新任务',
					description: '新建任务对话，让 WorkBuddy 加载最新的用户级 Sealos Skill',
				},
				{
					number: '04',
					title: '一句话上线并获取分享链接',
					description: '告诉 WorkBuddy 把刚生成的网页、看板或工具部署到 Sealos，直接拿到 HTTPS 公网地址',
				},
			],
			verifyTip: '在 WorkBuddy 中直接说「帮我把这个页面部署到 Sealos 并给我分享链接」即可验证生效',
		},
		workflow: {
			request: '把刚才生成的团队周报工具部署到 Sealos，给我一个可以直接发群里的公网地址',
			steps: [
				{ command: 'sealos-cli project inspect --json', output: 'Web app · static & API routes detected' },
				{
					command: 'sealos-cli skills guide first-deploy',
					output: 'Workspace ready · HTTPS endpoint prepared',
				},
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'Rollout complete · HTTPS link live',
				},
			],
			resultLabel: '线上链接已生成',
			result: 'https://my-app.sealos.run',
			resultDetail: '自动配好 HTTPS 公网访问地址，可直接分享给同事使用',
		},
		prompts: [
			{
				title: '把生成的工具发布成公网链接',
				prompt: '把刚才做好的网页工具部署到 Sealos，给我一个 HTTPS 访问地址',
				outcome: '自动完成托管与公网域名分配，打开即用',
			},
			{
				title: '给表单工具加上持久化数据库',
				prompt: '给当前应用加一个 PostgreSQL 数据库保存提交记录，并验证读写正常',
				outcome: '托管数据库自动就绪并注入应用配置',
			},
			{
				title: '改完需求一键更新线上版本',
				prompt: '把刚才改好的界面重新部署到 Sealos 的 my-app，确认线上已更新',
				outcome: '平滑更新线上版本，原分享链接保持不变',
			},
		],
		faqs: [
			{
				question: '不会写代码或不懂服务器，能用 WorkBuddy + Sealos 上线工具吗',
				answer: '可以，安装并打开 Sealos 客户端后全程由 WorkBuddy 通过自然语言完成检测、部署和健康验证，不需要手动配置服务器或域名',
			},
			{
				question: 'WorkBuddy 接入 Sealos 需要管理员权限或单独配 MCP 吗',
				answer: '不需要，Sealos Skill 与 sealos-cli 使用用户级配置，不要求配置 MCP，也不申请系统管理员权限',
			},
			{
				question: '担心 WorkBuddy 误删已有线上应用怎么办',
				answer: '所有删除类操作都会唤起 Sealos 客户端确认弹窗并列出目标环境，未得到你明确允许不会执行',
			},
		],
	},
	{
		slug: 'codebuddy',
		name: 'CodeBuddy',
		mark: 'CB',
		iconKey: 'codebuddy',
		color: '#10b981',
		shortDescription: '腾讯云 AI 编程 IDE 与 CLI',
		category: 'AI 编程 IDE 与 CLI',
		integrationMode: 'auto',
		integrationBadge: 'Sealos 客户端自动识别配置',
		lastModified: '2026-12-16T00:00:00Z',
		seo: {
			title: 'CodeBuddy 连接 Sealos：腾讯云 AI 编程工具一键部署与运维 | Sealos Skills',
			description:
				'安装并打开 Sealos 客户端后，自动为 CodeBuddy 配置 Sealos Skill 与 sealos-cli，无需配置 MCP，在编辑器或终端里直接部署应用、建库和查日志',
			keywords: ['CodeBuddy 部署', 'CodeBuddy Sealos', 'CodeBuddy Skills', '腾讯云 CodeBuddy', 'sealos-cli'],
		},
		hero: {
			headline: '让 CodeBuddy 写完代码直接部署到 Sealos',
			lead: '安装并打开 Sealos 客户端后，自动为 CodeBuddy 配好 Sealos Skill 与 sealos-cli，无需手动配置 MCP，在当前项目对话里完成上线、数据库配置与线上排障',
			highlights: ['自动识别本机 CodeBuddy 环境', '无需手动添加 MCP Server', '删除类操作需在 Sealos 客户端确认'],
		},
		setup: {
			summary: '不需要手写部署脚本或切换控制台，四步即可让 CodeBuddy 直接操作 Sealos 云端资源',
			steps: [
				{
					number: '01',
					title: '安装并打开 Sealos 客户端',
					description: '安装最新版 Sealos 客户端并登录账号，确保当前目标工作区已选中',
				},
				{
					number: '02',
					title: '确认 Sealos Skill 已开启',
					description:
						'前往「设置 → 连接 → 外部 Agent → Sealos Skill」查看状态，默认开启并自动为已安装的 CodeBuddy 配置好 Skill 与 CLI',
				},
				{
					number: '03',
					title: '在 CodeBuddy 中打开新会话',
					description: '在你的项目目录启动或刷新 CodeBuddy 对话，自动加载用户级 Sealos Skill 上下文',
				},
				{
					number: '04',
					title: '用自然语言下达上线或运维需求',
					description: '直接说部署项目、创建数据库或扩容实例，CodeBuddy 会自动调用 sealos-cli 完成并回报结果',
				},
			],
			verifyTip: '在 CodeBuddy 对话中询问当前项目是否具备 Sealos 部署条件，即可确认已正确识别 Skill',
		},
		workflow: {
			request: '把当前后端服务部署到 Sealos，顺便配一个 Redis 缓存并给我公网地址',
			steps: [
				{
					command: 'sealos-cli project inspect --json',
					output: 'Go API service · port 8080 · Dockerfile ready',
				},
				{ command: 'sealos-cli skills guide first-deploy', output: 'Workspace preflight & cache plan ready' },
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'API & Redis deployed · health check passed',
				},
			],
			resultLabel: '服务与缓存已上线',
			result: 'https://api-service.sealos.run',
			resultDetail: '公网地址、托管 Redis 连接与健康检查状态已返回当前会话',
		},
		prompts: [
			{
				title: '代码直接上线',
				prompt: '把当前仓库部署到 Sealos，自动识别启动端口并返回可访问的 HTTPS 地址',
				outcome: '完成构建、发布与公网可达性验证',
			},
			{
				title: '一键配置缓存与数据库',
				prompt: '为当前服务创建 PostgreSQL 和 Redis 并注入环境变量，不要输出明文密码',
				outcome: '托管实例自动创建，内网凭据安全注入并脱敏',
			},
			{
				title: '查看异常日志并重发',
				prompt: '查看 my-app 在 Sealos 的运行日志，定位报错原因并修复后重新上线',
				outcome: '读取实时容器日志定位根因并完成滚动更新',
			},
		],
		faqs: [
			{
				question: 'CodeBuddy 需要单独安装 Sealos 插件或配置 MCP 吗',
				answer: '不需要，安装并打开 Sealos 客户端后会自动为本机已安装的 CodeBuddy 配置用户级 Sealos Skill 与 sealos-cli，无需配置 MCP',
			},
			{
				question: 'CodeBuddy IDE 和 CodeBuddy CLI 都可以用吗',
				answer: '都可以，Sealos 客户端采用用户级配置，同一台电脑上的兼容工具入口共享同一份 Sealos Skill 与 CLI 桥接能力',
			},
			{
				question: '在 CodeBuddy 里误触删除指令怎么办',
				answer: '所有删除应用、数据库、存储桶或密钥的操作都会在 Sealos 客户端弹出确认窗口，未获你本人确认不会执行',
			},
		],
	},
	{
		slug: 'qwen-code',
		name: 'Qwen Code',
		mark: 'QW',
		iconKey: 'qwen',
		color: '#615ced',
		shortDescription: '通义千问编码 Agent',
		category: '终端编码 Agent',
		integrationMode: 'auto',
		integrationBadge: 'Sealos 客户端自动识别配置',
		lastModified: '2026-12-15T00:00:00Z',
		seo: {
			title: 'Qwen Code 连接 Sealos：通义千问编码 Agent 一键部署上线 | Sealos Skills',
			description:
				'安装并打开 Sealos 客户端后，自动为 Qwen Code 配置 Sealos Skill 与 sealos-cli，无需配置 MCP，直接用中文自然语言部署应用、建库与排障',
			keywords: ['Qwen Code 部署', 'Qwen Code Sealos', '通义千问编码 Agent', 'sealos-cli', '中文 AI 部署'],
		},
		hero: {
			headline: '让 Qwen Code 用中文自然语言直接部署 Sealos 应用',
			lead: '安装并打开 Sealos 客户端后，自动为 Qwen Code 配好 Sealos Skill 与 sealos-cli，无需配置 MCP，在终端写完代码即可直接上线、配数据库和查日志',
			highlights: ['自动识别本机 Qwen Code 配置', '中文自然语言直达云端部署', '用户级配置无需管理员权限'],
		},
		setup: {
			summary: '安装 Sealos 客户端后即可为 Qwen Code 补齐从本地开发到云端上线的完整闭环',
			steps: [
				{
					number: '01',
					title: '安装并登录 Sealos 客户端',
					description: '下载最新版 Sealos 客户端并登录你的 Sealos 账号',
				},
				{
					number: '02',
					title: '确认 Sealos Skill 已启用',
					description: '前往「设置 → 连接 → 外部 Agent → Sealos Skill」，默认开启并自动配置 Qwen Code 入口',
				},
				{
					number: '03',
					title: '在项目目录启动 Qwen Code',
					description: '新建 Qwen Code 终端会话，让它读取最新的用户级 Sealos Skill',
				},
				{
					number: '04',
					title: '直接发出中文部署指令',
					description: '说出你的部署或运维目标，Qwen Code 会按规范调用 sealos-cli 并回传可验证结果',
				},
			],
			verifyTip: '在 Qwen Code 中输入「检测这个项目并告诉我如何部署到 Sealos」，即可确认 Skill 已生效',
		},
		workflow: {
			request: '把这个项目部署到 Sealos，给我访问地址并确认接口正常',
			steps: [
				{
					command: 'sealos-cli project inspect --json',
					output: 'Python FastAPI · port 8000 · dependencies detected',
				},
				{ command: 'sealos-cli skills guide first-deploy', output: 'Runtime & workspace preflight passed' },
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'Rollout complete · health check passed',
				},
			],
			resultLabel: '部署完成',
			result: 'https://my-app.sealos.run',
			resultDetail: '公网地址与实时健康状态已直接返回 Qwen Code 终端',
		},
		prompts: [
			{
				title: '中文一句部署上线',
				prompt: '把这个项目部署到 Sealos，并给我可访问的公网地址',
				outcome: '自动识别框架端口、构建部署并验证访问正常',
			},
			{
				title: '自动补齐数据库依赖',
				prompt: '给当前应用加一个 PostgreSQL 数据库，配好环境变量并验证连接',
				outcome: '托管数据库自动创建并注入连接配置',
			},
			{
				title: '排障并重新发布',
				prompt: '查一下 my-app 最近的 Sealos 容器日志，修复启动报错后重新部署',
				outcome: '基于线上日志快速修复并验证滚动更新成功',
			},
		],
		faqs: [
			{
				question: 'Qwen Code 接入 Sealos 需要手动配置 API Token 吗',
				answer: '不需要，sealos-cli 通过 Sealos 客户端本地桥接复用你的登录态与当前工作区，无需手动维护云端 Token',
			},
			{
				question: '除了 Qwen Code，通义灵码也支持吗',
				answer: '支持，Sealos 客户端覆盖 24 个常见 Agent 工具入口，包括 Qwen Code、通义灵码、CodeBuddy、Trae、Kiro 等',
			},
			{
				question: '可以在不中断当前工作区的情况下操作另一个工作区吗',
				answer: '可以，CLI 默认操作当前工作区，也支持指定 --workspace 并行处理其他工作区任务',
			},
		],
	},
	{
		slug: 'zcode',
		name: 'ZCode',
		mark: 'ZC',
		iconKey: 'zcode',
		color: '#171717',
		shortDescription: '智谱 AI 编程工作台 · 通用 Skills 接入',
		category: '国产 AI 编程工作台',
		integrationMode: 'generic-skills',
		integrationBadge: '通过通用 Skills 目录接入',
		lastModified: '2026-12-16T00:00:00Z',
		seo: {
			title: 'ZCode 连接 Sealos：智谱 AI 编程工作台部署与云端运维 | Sealos Skills',
			description:
				'安装并打开 Sealos 客户端后，ZCode 可通过通用 Skills 目录接入 Sealos Skill 与 sealos-cli，无需配置 MCP，直接部署应用、建库和弹性升降配',
			keywords: ['ZCode 部署', 'ZCode Sealos', '智谱 ZCode', 'ZCode Skills', 'sealos-cli'],
		},
		hero: {
			headline: '让 ZCode 通过通用 Skills 目录直接操作 Sealos',
			lead: '安装并打开 Sealos 客户端后，ZCode 可读取用户级通用 Skills 目录中的 Sealos Skill 并调用 sealos-cli，无需配置 MCP，用自然语言完成上线与运维',
			highlights: ['通过通用 Skills 目录规范接入', '无需配置 MCP Server', '删除类操作必须经 Sealos 客户端确认'],
		},
		setup: {
			summary: 'ZCode 支持读取标准 Skills 目录，配合本机 Sealos 客户端即可安全调用 sealos-cli 管理云端应用',
			steps: [
				{
					number: '01',
					title: '安装并打开 Sealos 客户端',
					description: '安装最新版 Sealos 客户端并登录账号，确保本地桥接与目标工作区已就绪',
				},
				{
					number: '02',
					title: '确认 Sealos Skill 已开启',
					description:
						'前往「设置 → 连接 → 外部 Agent → Sealos Skill」，开启后会同步写入用户级通用 Skills 目录与 sealos-cli',
				},
				{
					number: '03',
					title: '确认 ZCode 加载通用 Skills 目录',
					description: '在 ZCode 中确认已启用用户级通用 Skills 目录并开启新对话，加载 Sealos Skill 规范',
				},
				{
					number: '04',
					title: '在 ZCode 中下达云端部署任务',
					description: '直接让 ZCode 部署项目、创建数据库或调整实例配置，它会按 Skill 边界调用 CLI 完成操作',
				},
			],
			verifyTip: '在 ZCode 对话中让它检查当前项目的 Sealos 部署准备情况，即可确认已正确加载 Skill',
		},
		workflow: {
			request: '把这个前后端项目部署到 Sealos，并把 CPU 和内存调到 2C 4G',
			steps: [
				{
					command: 'sealos-cli project inspect --json',
					output: 'Fullstack app · port 3000 · build config ready',
				},
				{
					command: 'sealos-cli skills guide first-deploy',
					output: 'Resource quota & workspace preflight passed',
				},
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'Rollout complete · 2 vCPU / 4 GiB healthy',
				},
			],
			resultLabel: '部署与升配已完成',
			result: 'https://my-app.sealos.run',
			resultDetail: '应用已按 2C 4G 规格上线，公网地址与健康状态已返回会话',
		},
		prompts: [
			{
				title: '全栈项目一键上线',
				prompt: '把当前项目部署到 Sealos，并给我可以直接访问的公网地址',
				outcome: '自动完成构建、部署和健康检查验证',
			},
			{
				title: '按需调整资源规格',
				prompt: '把 my-app 的实例规格升配到 2 核 4G，确认滚动更新完成且服务正常',
				outcome: '无中断完成弹性升配并验证新实例就绪',
			},
			{
				title: '排查线上报错日志',
				prompt: '拉取 my-app 最近 200 行 Sealos 日志，帮我定位接口 500 的原因',
				outcome: '快速定位线上错误堆栈并给出修复建议',
			},
		],
		faqs: [
			{
				question: 'ZCode 是如何接入 Sealos Skill 的',
				answer: 'ZCode 通过用户级通用 Skills 目录接入 Sealos Skill，不依赖专用插件，只需保持 Sealos 客户端开启该开关并让 ZCode 加载通用 Skills 目录',
			},
			{
				question: '接入 Sealos 后需要把账号密钥写进项目吗',
				answer: '不需要，sealos-cli 通过 Sealos 客户端本地桥接访问你已登录的工作区，无需在项目仓库中存放任何凭证',
			},
			{
				question: '删除数据库或应用时有防护吗',
				answer: '有，所有删除类操作都会触发 Sealos 客户端本地确认弹窗，只有你亲自同意后才会执行',
			},
		],
	},
	{
		slug: 'kimi-code',
		name: 'Kimi Code',
		mark: 'KM',
		iconKey: 'kimi',
		color: '#171717',
		shortDescription: 'Kimi 终端编程助手 · 通用 Skills 接入',
		category: '国产终端编程 Agent',
		integrationMode: 'generic-skills',
		integrationBadge: '通过通用 Skills 目录接入',
		lastModified: '2026-12-16T00:00:00Z',
		seo: {
			title: 'Kimi Code 连接 Sealos：终端里直接部署应用与运维数据库 | Sealos Skills',
			description:
				'安装并打开 Sealos 客户端后，Kimi Code 可通过通用 Skills 目录接入 Sealos Skill 与 sealos-cli，无需配置 MCP，在终端中完成部署、查日志与升降配',
			keywords: ['Kimi Code 部署', 'Kimi Code Sealos', 'Kimi Code Skills', '月之暗面 Kimi', 'sealos-cli'],
		},
		hero: {
			headline: '让 Kimi Code 在终端里直接操作 Sealos',
			lead: '安装并打开 Sealos 客户端后，Kimi Code 可通过用户级通用 Skills 目录加载 Sealos Skill 并调用 sealos-cli，无需配置 MCP，写完代码即可交付上线',
			highlights: ['通过通用 Skills 目录规范接入', '无需配置 MCP Server', '删除类操作必须经 Sealos 客户端确认'],
		},
		setup: {
			summary: 'Kimi Code 支持标准 Skills 目录，配合本机 Sealos 客户端即可在终端中安全完成云端部署与排障',
			steps: [
				{
					number: '01',
					title: '安装并打开 Sealos 客户端',
					description: '安装最新版 Sealos 客户端并登录账号，确保本地桥接与目标工作区已就绪',
				},
				{
					number: '02',
					title: '确认 Sealos Skill 已开启',
					description:
						'前往「设置 → 连接 → 外部 Agent → Sealos Skill」，开启后会同步写入用户级通用 Skills 目录与 sealos-cli',
				},
				{
					number: '03',
					title: '确认 Kimi Code 加载通用 Skills 目录',
					description: '在项目目录启动 Kimi Code，确保其已读取用户级通用 Skills 目录并刷新上下文',
				},
				{
					number: '04',
					title: '在终端中直接下达云端指令',
					description: '用自然语言让 Kimi Code 部署项目、查看日志或创建数据库，它会自动调用 sealos-cli 执行',
				},
			],
			verifyTip: '在 Kimi Code 会话中让它列出当前可用 Skills 并检查项目的 Sealos 部署条件即可确认连通',
		},
		workflow: {
			request: '把这个 Python 接口服务部署到 Sealos，并查看启动日志确认健康检查通过',
			steps: [
				{
					command: 'sealos-cli project inspect --json',
					output: 'FastAPI service · port 8000 · requirements detected',
				},
				{
					command: 'sealos-cli skills guide first-deploy',
					output: 'Workspace preflight & runtime checks passed',
				},
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'Service healthy · https://api-py.sealos.run',
				},
			],
			resultLabel: '部署与日志核验完成',
			result: 'https://api-py.sealos.run',
			resultDetail: '服务已通过健康检查，启动日志与公网地址已回传终端会话',
		},
		prompts: [
			{
				title: '终端一键部署上线',
				prompt: '把当前目录的服务部署到 Sealos，并把公网地址和健康状态返回给我',
				outcome: '自动完成打包、部署和就绪验证',
			},
			{
				title: '快速查日志定位异常',
				prompt: '查看 my-app 在 Sealos 的最近日志和实例状态，有异常直接告诉我原因',
				outcome: '拉取真实容器日志并输出清晰排障结论',
			},
			{
				title: '创建托管数据库',
				prompt: '给当前项目新建一个 PostgreSQL 数据库并自动注入连接配置，不要打印明文密码',
				outcome: '托管数据库就绪且凭据按规范脱敏保护',
			},
		],
		faqs: [
			{
				question: 'Kimi Code 是如何识别 Sealos Skill 的',
				answer: 'Kimi Code 通过用户级通用 Skills 目录接入 Sealos Skill，不要求手动配置 MCP，只需保持 Sealos 客户端开启对应开关即可',
			},
			{
				question: '在终端使用 Kimi Code 时需要先手动运行 kubeconfig 吗',
				answer: '不需要，sealos-cli 直接通过 Sealos 客户端本地桥接连接当前授权工作区，无需手动导出或维护 kubeconfig',
			},
			{
				question: '如果想切换到测试工作区部署怎么做',
				answer: '可以在 Sealos 客户端切换当前工作区，或在对话中告知 Kimi Code 目标工作区名称以通过 --workspace 显式指定',
			},
		],
	},
	{
		slug: 'codex',
		name: 'Codex',
		mark: 'CX',
		iconKey: 'codex',
		color: '#10a37f',
		shortDescription: 'Codex CLI 与 Codex App',
		category: '终端与桌面编码 Agent',
		integrationMode: 'auto',
		integrationBadge: 'Sealos 客户端自动识别配置',
		lastModified: '2026-12-15T00:00:00Z',
		seo: {
			title: 'Codex 连接 Sealos：零配置部署应用与运维数据库 | Sealos Skills',
			description:
				'安装并打开 Sealos 客户端后，自动为 Codex CLI 与 Codex App 配置 Sealos Skill 与 sealos-cli，无需配置 MCP，直接用自然语言部署项目、创建数据库和排查日志',
			keywords: ['Codex 部署', 'Codex Sealos', 'Codex Skills', 'sealos-cli', 'AI Agent 云部署'],
		},
		hero: {
			headline: '让 Codex 直接把代码部署到 Sealos',
			lead: '安装并打开 Sealos 客户端后，自动为 Codex CLI 与 Codex App 配好 Sealos Skill 与 sealos-cli，无需手动配置 MCP，在当前会话里直接上线、建库与排障',
			highlights: ['自动识别本机 Codex 环境', '无需手动添加 MCP Server', '删除类操作需在 Sealos 客户端确认'],
		},
		setup: {
			summary: '不需要手写配置文件或复制命令，按以下四步即可让 Codex 获得 Sealos 云端操作能力',
			steps: [
				{
					number: '01',
					title: '安装并登录 Sealos 客户端',
					description: '下载最新版 Sealos 客户端并登录你的 Sealos 账号，确认已选中目标工作区',
				},
				{
					number: '02',
					title: '确认 Sealos Skill 处于开启状态',
					description:
						'打开「设置 → 连接 → 外部 Agent → Sealos Skill」，默认开启，会自动写入用户级 Skill 与 sealos-cli 入口',
				},
				{
					number: '03',
					title: '重新打开或新建 Codex 会话',
					description: '在你的项目目录启动 Codex CLI 或打开 Codex App，让会话加载最新的用户级 Skills',
				},
				{
					number: '04',
					title: '直接用自然语言发起云端任务',
					description:
						'告诉 Codex 把项目部署到 Sealos、加数据库或查日志，它会按 Skill 规范调用 sealos-cli 并返回验证结果',
				},
			],
			verifyTip: '可在 Codex 中直接询问「你现在可以使用 Sealos Skill 吗」，或让它执行一次项目检测来确认生效',
		},
		workflow: {
			request: '把这个 Next.js 项目部署到 Sealos，顺便配好健康检查并给我公网地址',
			steps: [
				{ command: 'sealos-cli project inspect --json', output: 'Next.js · port 3000 · dependencies detected' },
				{
					command: 'sealos-cli skills guide first-deploy',
					output: 'Runtime, image and workspace preflight ready',
				},
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'Rollout complete · health check passed',
				},
			],
			resultLabel: '部署完成',
			result: 'https://my-app.sealos.run',
			resultDetail: '公网访问地址、工作负载状态与运行信息已直接返回到 Codex 会话',
		},
		prompts: [
			{
				title: '本地项目首次上线',
				prompt: '把这个项目部署到 Sealos，并给我可访问的公网地址',
				outcome: '自动识别框架与端口，构建上线并验证 HTTP 可达性',
			},
			{
				title: '补齐数据库并注入连接',
				prompt: '给当前应用创建一个 PostgreSQL 数据库，把连接信息注入应用配置并验证连通',
				outcome: '托管数据库就绪且凭据按规范注入，不在对话里明文扩散',
			},
			{
				title: '读取日志并定位重启原因',
				prompt: '检查 my-app 在 Sealos 上的运行状态和最近日志，定位重启原因并给出修复方案',
				outcome: '拉取工作负载状态与容器日志，结合仓库代码直接定位问题',
			},
		],
		faqs: [
			{
				question: 'Codex CLI 和 Codex App 都需要分别安装插件吗',
				answer: '不需要，安装并打开 Sealos 客户端后会自动识别本机已安装的 Codex 入口并写入用户级 Sealos Skill 与 sealos-cli，无需逐个安装插件',
			},
			{
				question: 'Codex 调用 sealos-cli 时需要把 kubeconfig 暴露给模型吗',
				answer: '不需要，CLI 通过 Sealos 客户端本地桥接访问当前授权工作区，无需手动导出 kubeconfig 或配置额外云端密钥',
			},
			{
				question: 'Codex 会未经确认就删除线上应用吗',
				answer: '不会，凡是删除应用、项目、数据库、存储桶或 Key 的操作都会在 Sealos 客户端弹出确认界面，只有你明确允许才会执行',
			},
		],
	},
	{
		slug: 'claude-code',
		name: 'Claude Code',
		mark: 'CC',
		iconKey: 'claude',
		color: '#d77655',
		shortDescription: '终端里的编码 Agent',
		category: '终端编码 Agent',
		integrationMode: 'auto',
		integrationBadge: 'Sealos 客户端自动识别配置',
		lastModified: '2026-12-15T00:00:00Z',
		seo: {
			title: 'Claude Code 连接 Sealos：自然语言部署与排障 | Sealos Skills',
			description:
				'通过 Sealos 客户端自动为 Claude Code 配置 Sealos Skill 与 sealos-cli，无需配置 MCP，在终端会话中直接部署应用、创建托管数据库和排查线上日志',
			keywords: ['Claude Code 部署', 'Claude Code Sealos', 'Claude Code Skills', 'sealos-cli', '无需 MCP'],
		},
		hero: {
			headline: '让 Claude Code 在终端里直接完成部署与运维',
			lead: '安装并打开 Sealos 客户端后，自动为 Claude Code 配好 Sealos Skill 与 sealos-cli，无需配置 MCP Server，写完代码即可直接上线、接数据库与查日志',
			highlights: ['自动写入用户级 Claude Code Skill', '无需 MCP 与管理员权限', '完整沿用 Sealos 预检与安全护栏'],
		},
		setup: {
			summary: '保持你熟悉的 Claude Code 终端工作流，只需确保 Sealos 客户端处于登录状态即可接通云端能力',
			steps: [
				{
					number: '01',
					title: '安装并打开 Sealos 客户端',
					description: '完成安装并登录 Sealos 账号，选择你希望交付应用的工作区',
				},
				{
					number: '02',
					title: '确认 Sealos Skill 默认开启',
					description:
						'在「设置 → 连接 → 外部 Agent → Sealos Skill」中可查看启用状态，客户端会自动配置 Claude Code 所需的 Skill 与 CLI',
				},
				{
					number: '03',
					title: '在项目目录启动 Claude Code',
					description: '新建一个 Claude Code 会话，让它读取用户级 Skill 与当前代码仓库上下文',
				},
				{
					number: '04',
					title: '用自然语言下达上线或排障指令',
					description:
						'从构建部署、创建 Redis / PostgreSQL 到查看容器日志，均由 Claude Code 调起 sealos-cli 自动完成',
				},
			],
			verifyTip: '启动新会话后，让 Claude Code 检测当前项目是否具备 Sealos 部署条件即可确认 Skill 已加载',
		},
		workflow: {
			request: '给这个后端服务加一个 PostgreSQL 和 Redis，部署到 Sealos 并验证接口健康',
			steps: [
				{ command: 'sealos-cli skills guide database', output: 'PostgreSQL · Redis · workspace quota checked' },
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'Database and application deployed · env injected',
				},
				{ command: 'sealos-cli app status my-app --json', output: 'Running · readiness probe healthy' },
			],
			resultLabel: '依赖与服务已就绪',
			result: 'PostgreSQL · Redis · Running',
			resultDetail: '连接信息已自动注入应用配置，健康检查通过',
		},
		prompts: [
			{
				title: '全栈项目一键部署',
				prompt: '分析这个仓库的构建与启动方式，部署到 Sealos 并验证首页可访问',
				outcome: '完成预检、镜像构建与部署，并返回公网地址和健康状态',
			},
			{
				title: '线上故障闭环修复',
				prompt: '查看 my-app 的线上状态和最近错误日志，定位启动失败原因并修复后重新部署',
				outcome: '结合容器日志与本地源码完成定位、修改和重新验证',
			},
			{
				title: '接入私有对象存储',
				prompt: '为当前应用创建一个 Sealos 私有对象存储桶，注入凭据并测试上传读取',
				outcome: '自动创建受保护存储桶并验证真实读写路径',
			},
		],
		faqs: [
			{
				question: 'Claude Code 接入 Sealos 需要手动配置 MCP JSON 吗',
				answer: '不需要，Sealos Skill 与 sealos-cli 通过用户级配置自动生效，不要求维护额外的 MCP Server 进程',
			},
			{
				question: '如果我想在多个 Sealos 工作区之间切换怎么办',
				answer: 'CLI 默认操作 Sealos 客户端当前选中的工作区，也支持在命令中通过 --workspace 指定目标工作区，不打断当前界面',
			},
			{
				question: '如何临时关闭 Claude Code 的 Sealos Skill',
				answer: '在 Sealos 客户端「设置 → 连接 → 外部 Agent → Sealos Skill」关闭总开关即可移除受管 Skill 与 CLI 入口，随时可以重新开启',
			},
		],
	},
	{
		slug: 'cursor',
		name: 'Cursor',
		mark: 'CU',
		iconKey: 'cursor',
		color: '#171717',
		shortDescription: 'AI 代码编辑器',
		category: 'AI 代码编辑器',
		integrationMode: 'auto',
		integrationBadge: 'Sealos 客户端自动识别配置',
		lastModified: '2026-12-15T00:00:00Z',
		seo: {
			title: 'Cursor 连接 Sealos：在编辑器里直接部署和运维应用 | Sealos Skills',
			description:
				'安装并打开 Sealos 客户端后，自动为 Cursor 配置 Sealos Skill 与 sealos-cli，无需配置 MCP，写完代码即可在 Cursor Agent 中直接上线、建库和查日志',
			keywords: ['Cursor 部署', 'Cursor Sealos', 'Cursor Skills', 'sealos-cli', 'AI 编辑器部署'],
		},
		hero: {
			headline: '在 Cursor 里写完代码，顺手把应用部署到 Sealos',
			lead: '安装并打开 Sealos 客户端后，自动为 Cursor 配好 Sealos Skill 与 sealos-cli，无需离开编辑器切控制台，直接用自然语言完成部署、数据库配置和日志排查',
			highlights: ['自动识别本机 Cursor 配置', '写代码与云端交付在同一会话完成', '密钥输出按 CLI 规则脱敏'],
		},
		setup: {
			summary: '不需要安装额外编辑器插件或手动配 MCP，开启 Sealos 客户端后即可在 Cursor Agent 中直接使用',
			steps: [
				{
					number: '01',
					title: '安装并登录 Sealos 客户端',
					description: '打开 Sealos 客户端并完成登录，确认你的目标工作区可用',
				},
				{
					number: '02',
					title: '确认外部 Agent 能力已启用',
					description:
						'前往「设置 → 连接 → 外部 Agent → Sealos Skill」，默认开启，自动为已安装的 Cursor 写入 Skill 与 CLI 入口',
				},
				{
					number: '03',
					title: '在 Cursor 中开启新 Agent 对话',
					description: '打开当前项目并新建 Agent 会话，确保加载最新的用户级 Skill 上下文',
				},
				{
					number: '04',
					title: '用一句话完成上线与验证',
					description: '告诉 Cursor 部署当前应用、补齐数据库或查看线上报错，直接拿到公网地址与状态',
				},
			],
			verifyTip:
				'在 Cursor Agent 中输入「帮我检查这个项目部署到 Sealos 需要哪些配置」，即可确认已识别 Sealos Skill',
		},
		workflow: {
			request: '把这个前端加 API 项目部署到 Sealos，并返回可预览的线上地址',
			steps: [
				{
					command: 'sealos-cli project inspect --json',
					output: 'Full-stack workspace · build & start commands ready',
				},
				{
					command: 'sealos-cli skills guide first-deploy',
					output: 'Workspace quota & port exposure validated',
				},
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'Rollout complete · HTTPS endpoint active',
				},
			],
			resultLabel: '线上预览已就绪',
			result: 'https://my-app.sealos.run',
			resultDetail: '无需切出 Cursor，部署地址与运行状态已同步返回',
		},
		prompts: [
			{
				title: '编辑器内一键上线',
				prompt: '把当前 Cursor 打开的项目部署到 Sealos，并把访问地址发给我',
				outcome: '自动完成项目检测、构建上线和公网可达性检查',
			},
			{
				title: '修改代码后滚动更新',
				prompt: '把刚才修复的接口重新部署到 Sealos 的 my-app，并验证新版本健康检查通过',
				outcome: '触发滚动更新并确认新实例状态正常',
			},
			{
				title: '直接看线上容器日志',
				prompt: '拉取 my-app 最近 100 行 Sealos 日志，定位 500 报错对应的代码位置',
				outcome: '将线上报错与当前编辑器中的源码直接对应起来',
			},
		],
		faqs: [
			{
				question: 'Cursor 里还需要单独安装 Sealos 扩展吗',
				answer: '不需要，Sealos 客户端会自动为已安装的 Cursor 配置用户级 Skill 与 sealos-cli，无需去扩展市场单独安装',
			},
			{
				question: '没有安装 Cursor 的机器会被创建空配置吗',
				answer: '不会，Sealos 客户端只会为本机已检测到的兼容工具写入配置，未安装的工具不会生成空目录或多余文件',
			},
			{
				question: 'Cursor 里的环境变量和数据库密码会泄露到聊天记录吗',
				answer: '连接信息会自动注入应用配置，CLI 对密钥类输出按规则脱敏，减少敏感凭据在会话中暴露的风险',
			},
		],
	},
	{
		slug: 'antigravity',
		name: 'Antigravity',
		mark: 'AG',
		iconKey: 'antigravity',
		color: '#4285f4',
		shortDescription: 'Google 反重力 Agent IDE',
		category: 'Agent 原生 IDE',
		integrationMode: 'auto',
		integrationBadge: 'Sealos 客户端自动识别配置',
		lastModified: '2026-12-15T00:00:00Z',
		seo: {
			title: 'Antigravity（反重力）连接 Sealos：一键部署与运维应用 | Sealos Skills',
			description:
				'安装并打开 Sealos 客户端后，自动为 Google Antigravity（反重力）配置 Sealos Skill 与 sealos-cli，无需配置 MCP，直接用自然语言部署应用、建库和查日志',
			keywords: [
				'Antigravity 部署',
				'Google Antigravity Sealos',
				'反重力 IDE 部署',
				'Antigravity Skills',
				'sealos-cli',
			],
		},
		hero: {
			headline: '让 Antigravity 直接把多智能体产物部署到 Sealos',
			lead: '安装并打开 Sealos 客户端后，自动为 Google Antigravity（反重力）配好 Sealos Skill 与 sealos-cli，无需配置 MCP，从代码生成到云端上线与排障一次完成',
			highlights: [
				'自动识别本机 Antigravity 环境',
				'无需手动配置 MCP Server',
				'删除类操作需在 Sealos 客户端确认',
			],
		},
		setup: {
			summary: '安装 Sealos 客户端即可自动为 Antigravity 接入 Sealos 云端能力，四步完成配置',
			steps: [
				{
					number: '01',
					title: '安装并登录 Sealos 客户端',
					description: '打开最新版 Sealos 客户端并登录你的 Sealos 账号，确认已选好目标工作区',
				},
				{
					number: '02',
					title: '确认 Sealos Skill 默认开启',
					description:
						'在「设置 → 连接 → 外部 Agent → Sealos Skill」中默认开启，自动为 Antigravity 写入用户级 Skill 与 CLI 入口',
				},
				{
					number: '03',
					title: '在 Antigravity 中新建任务会话',
					description: '打开当前项目并启动新对话，让 Antigravity 自动发现用户级 Sealos Skill',
				},
				{
					number: '04',
					title: '用自然语言下达上线或运维指令',
					description:
						'直接告诉 Antigravity 部署应用、创建数据库或排查日志，它会调用 sealos-cli 并返回验证结果',
				},
			],
			verifyTip:
				'在 Antigravity 中输入「检测当前项目的 Sealos 部署条件」，看到它调用 sealos-cli project inspect 即已生效',
		},
		workflow: {
			request: '把这个应用部署到 Sealos，顺便配好 PostgreSQL 并给我可访问的公网地址',
			steps: [
				{
					command: 'sealos-cli project inspect --json',
					output: 'Full-stack app · port 3000 · dependencies ready',
				},
				{ command: 'sealos-cli skills guide first-deploy', output: 'Preflight & workspace quota verified' },
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'Rollout complete · health check passed',
				},
			],
			resultLabel: '部署完成',
			result: 'https://my-app.sealos.run',
			resultDetail: '公网地址、数据库状态与健康检查结果已返回 Antigravity 会话',
		},
		prompts: [
			{
				title: '一键部署当前项目',
				prompt: '把这个项目部署到 Sealos，并给我可访问的公网地址',
				outcome: '自动完成项目检测、镜像构建和公网健康检查',
			},
			{
				title: '创建数据库并自动注入连接',
				prompt: '给当前应用新增一个 PostgreSQL 数据库，注入环境变量后验证连通',
				outcome: '托管数据库自动就绪，连接凭据按规范注入与脱敏',
			},
			{
				title: '排查线上启动报错',
				prompt: '拉取 my-app 的 Sealos 状态和容器日志，定位异常并修复后重新上线',
				outcome: '基于真实容器日志定位代码问题并完成滚动更新',
			},
		],
		faqs: [
			{
				question: 'Antigravity（反重力）接入 Sealos 需要手动配 MCP 吗',
				answer: '不需要，安装并打开 Sealos 客户端后会自动为本机 Antigravity 配好用户级 Sealos Skill 与 sealos-cli，无需手动维护 MCP Server',
			},
			{
				question: 'Antigravity 里的多个 Agent 可以同时操作 Sealos 吗',
				answer: '可以，sealos-cli 支持默认当前工作区或通过 --workspace 指定目标工作区并行执行，且所有删除操作都受客户端确认保护',
			},
			{
				question: '如何在 Sealos 客户端里同时把 Antigravity CLI 当本地 Agent 使用',
				answer: '最新版 Sealos 客户端已在「设置 → Agents → 本地 Agent」中内置支持 Antigravity CLI，既可在客户端内调用，也可从 Antigravity 反向操作 Sealos',
			},
		],
	},
	{
		slug: 'opencode',
		name: 'OpenCode',
		mark: 'OP',
		iconKey: 'opencode',
		color: '#211e1e',
		shortDescription: '开源终端编码 Agent',
		category: '开源终端 Agent',
		integrationMode: 'auto',
		integrationBadge: 'Sealos 客户端自动识别配置',
		lastModified: '2026-12-15T00:00:00Z',
		seo: {
			title: 'OpenCode 连接 Sealos：开源终端 Agent 一键部署与运维 | Sealos Skills',
			description:
				'安装并打开 Sealos 客户端后，自动为 OpenCode 配置 Sealos Skill 与 sealos-cli，无需配置 MCP，在终端用自然语言部署应用、建库与排查日志',
			keywords: ['OpenCode 部署', 'OpenCode Sealos', 'OpenCode Skills', 'sealos-cli', '开源编码 Agent'],
		},
		hero: {
			headline: '让 OpenCode 在终端里直接完成云端部署与排障',
			lead: '安装并打开 Sealos 客户端后，自动为 OpenCode 配好 Sealos Skill 与 sealos-cli，无需配置 MCP 或手写 YAML，在熟悉的终端工作流里完成上线、建库和日志排查',
			highlights: [
				'自动识别本机 OpenCode 配置',
				'结构化 JSON 输出便于精准排障',
				'删除操作需在 Sealos 客户端确认',
			],
		},
		setup: {
			summary: '无需修改模型配置或维护 MCP Server，安装 Sealos 客户端即可为 OpenCode 接通云端能力',
			steps: [
				{
					number: '01',
					title: '安装并登录 Sealos 客户端',
					description: '打开最新版 Sealos 客户端并登录账号，确认目标工作区已选中',
				},
				{
					number: '02',
					title: '确认 Sealos Skill 默认开启',
					description:
						'在「设置 → 连接 → 外部 Agent → Sealos Skill」中默认开启，自动写入 OpenCode 用户级 Skill 与 CLI 入口',
				},
				{
					number: '03',
					title: '在项目目录启动 OpenCode',
					description: '新建 OpenCode 会话以读取最新的用户级 Sealos Skill',
				},
				{
					number: '04',
					title: '用自然语言部署与维护服务',
					description: '直接告诉 OpenCode 部署项目、挂数据库或查容器日志，自动执行并回传结果',
				},
			],
			verifyTip: '在 OpenCode 中让它运行项目部署预检，看到调用 sealos-cli 即表示接入成功',
		},
		workflow: {
			request: '把这个 Go 服务部署到 Sealos，配上健康检查并把公网地址发给我',
			steps: [
				{
					command: 'sealos-cli project inspect --json',
					output: 'Go service · port 8080 · Dockerfile detected',
				},
				{
					command: 'sealos-cli skills guide first-deploy',
					output: 'Preflight checks & workspace limits passed',
				},
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'Rollout complete · health check passed',
				},
			],
			resultLabel: '部署完成',
			result: 'https://my-app.sealos.run',
			resultDetail: '公网地址与实时工作负载状态已返回 OpenCode 终端',
		},
		prompts: [
			{
				title: '终端直接部署项目',
				prompt: '把这个仓库部署到 Sealos，完成后把访问地址发给我',
				outcome: '自动完成环境检测、镜像构建和公网健康验证',
			},
			{
				title: '补齐缓存与数据库',
				prompt: '给当前应用加一个 Redis 和 PostgreSQL，配置好连接后验证可用',
				outcome: '托管依赖自动创建并注入到应用配置',
			},
			{
				title: '定位线上容器异常',
				prompt: '检查 Sealos 上 my-app 的状态和容器日志，找出接口报错原因',
				outcome: '拉取真实线上日志并与当前代码对照排查',
			},
		],
		faqs: [
			{
				question: 'OpenCode 连接 Sealos 会改动我的项目仓库吗',
				answer: '不会，Sealos Skill 与 sealos-cli 均属于用户级配置，不会往项目仓库写入私有密钥或额外配置',
			},
			{
				question: 'OpenCode 切换不同模型时还能正常用 Sealos Skills 吗',
				answer: '可以，Sealos Skill 通过标准文档与 sealos-cli 工作，不绑定特定大模型供应商',
			},
			{
				question: '如何关闭 OpenCode 的 Sealos Skill',
				answer: '在 Sealos 客户端「设置 → 连接 → 外部 Agent → Sealos Skill」关闭总开关即可统一移除受管入口，重新开启即恢复',
			},
		],
	},
	{
		slug: 'windsurf',
		name: 'Windsurf',
		mark: 'WI',
		iconKey: 'windsurf',
		color: '#0fb8a0',
		shortDescription: 'Agentic IDE',
		category: 'Agentic IDE',
		integrationMode: 'auto',
		integrationBadge: 'Sealos 客户端自动识别配置',
		lastModified: '2026-12-15T00:00:00Z',
		seo: {
			title: 'Windsurf 连接 Sealos：Agentic IDE 一句话上线与运维 | Sealos Skills',
			description:
				'通过 Sealos 客户端自动为 Windsurf 配置 Sealos Skill 与 sealos-cli，无需配置 MCP，在 Windsurf Cascade 中用自然语言完成应用部署、数据库管理与排障',
			keywords: ['Windsurf 部署', 'Windsurf Sealos', 'Windsurf Skills', 'sealos-cli', 'Agentic IDE 部署'],
		},
		hero: {
			headline: '让 Windsurf 从编码到云端上线一气呵成',
			lead: '安装并打开 Sealos 客户端后，自动为 Windsurf 配好 Sealos Skill 与 sealos-cli，无需手动维护 MCP，在 Cascade 对话里直接部署应用、建库与查日志',
			highlights: ['自动识别本机 Windsurf 环境', '统一 CLI 通道操作云端资源', '删除资源前必须经过人工确认'],
		},
		setup: {
			summary: '在 Windsurf 中保留原有开发习惯，只需开启 Sealos 客户端即可打通本地项目与云端运行环境',
			steps: [
				{
					number: '01',
					title: '安装并登录 Sealos 客户端',
					description: '下载最新版 Sealos 客户端并完成账号登录',
				},
				{
					number: '02',
					title: '确认 Sealos Skill 已开启',
					description: '在「设置 → 连接 → 外部 Agent → Sealos Skill」查看开关，默认开启且无需管理员权限',
				},
				{
					number: '03',
					title: '在 Windsurf 中新建 Cascade 会话',
					description: '打开目标仓库并开启新对话，让 Agent 读取最新的 Sealos Skill 规则',
				},
				{
					number: '04',
					title: '下达部署、建库或运维指令',
					description: 'Windsurf 会按 Skill 指导调用 sealos-cli 完成云端变更并回传验证状态',
				},
			],
			verifyTip: '在 Windsurf 中发起一次项目检查，看到它调用 sealos-cli project inspect 即表示接入成功',
		},
		workflow: {
			request: '帮我把当前项目部署到 Sealos，并挂一个 MySQL 数据库',
			steps: [
				{ command: 'sealos-cli skills guide database', output: 'MySQL · workspace quota checked' },
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'MySQL & application deployed · rollout healthy',
				},
				{ command: 'sealos-cli app status my-app --json', output: 'Running · database connection verified' },
			],
			resultLabel: '应用与数据库已上线',
			result: 'MySQL · Running',
			resultDetail: '数据库已就绪并注入应用环境，公网访问验证通过',
		},
		prompts: [
			{
				title: '代码仓库直接上线',
				prompt: '把当前 Windsurf 工作区里的项目部署到 Sealos，并返回访问地址',
				outcome: '自动完成依赖识别、镜像构建与公网访问验证',
			},
			{
				title: '创建并连接托管数据库',
				prompt: '给 my-app 新增一个 MySQL 数据库，注入连接配置后重启验证',
				outcome: '托管 MySQL 创建完成并完成真实连通校验',
			},
			{
				title: '查看资源与运行状态',
				prompt: '列出当前 Sealos 工作区里正在运行的应用和数据库状态',
				outcome: '返回与 Sealos 客户端一致的实时云端资源视图',
			},
		],
		faqs: [
			{
				question: 'Windsurf 使用 Sealos Skills 需要系统管理员权限吗',
				answer: '不需要，所有 Skill 与 CLI 入口均写入用户级目录，不申请 macOS 管理员权限或 Windows UAC 提权',
			},
			{
				question: '如果 Sealos 客户端当前没有打开，Windsurf 调用 CLI 会怎样',
				answer: 'CLI 的云端命令会尝试在后台拉起 Sealos 客户端本地桥接；如果桥接不可达会明确报错，不会回退缓存凭据或绕过授权',
			},
			{
				question: '能否让 Windsurf 只查看日志而不做变更',
				answer: '可以，直接说明只检查状态与日志，Agent 会仅调用只读查询命令并输出诊断结论',
			},
		],
	},
	{
		slug: 'gemini-cli',
		name: 'Gemini CLI',
		mark: 'GE',
		iconKey: 'gemini',
		color: '#4285f4',
		shortDescription: 'Google 终端 Agent',
		category: '终端编码 Agent',
		integrationMode: 'auto',
		integrationBadge: 'Sealos 客户端自动识别配置',
		lastModified: '2026-12-15T00:00:00Z',
		seo: {
			title: 'Gemini CLI 连接 Sealos：终端自然语言部署与运维 | Sealos Skills',
			description:
				'安装并打开 Sealos 客户端后，自动为 Gemini CLI 配置 Sealos Skill 与 sealos-cli，无需配置 MCP，在终端用自然语言部署应用、创建数据库和排查日志',
			keywords: ['Gemini CLI 部署', 'Gemini CLI Sealos', 'Gemini CLI Skills', 'sealos-cli', '终端 Agent 部署'],
		},
		hero: {
			headline: '让 Gemini CLI 在终端里直接管理 Sealos 云端应用',
			lead: '安装并打开 Sealos 客户端后，自动为 Gemini CLI 配好 Sealos Skill 与 sealos-cli，无需手写 YAML 或配置 MCP，在命令行用自然语言完成上线与排障',
			highlights: ['自动配置用户级 Gemini CLI Skill', '返回结构化 JSON 便于准确排障', '零 MCP 维护成本'],
		},
		setup: {
			summary: '适合习惯命令行开发的工程师，四个步骤即可把 Sealos 云端能力接入 Gemini CLI',
			steps: [
				{
					number: '01',
					title: '安装并打开 Sealos 客户端',
					description: '安装最新版 Sealos 客户端并登录账号，确认当前工作区已就绪',
				},
				{
					number: '02',
					title: '保持 Sealos Skill 开启',
					description:
						'在「设置 → 连接 → 外部 Agent → Sealos Skill」中默认开启，自动为 Gemini CLI 配置好 Skill 与 CLI',
				},
				{
					number: '03',
					title: '在项目目录启动 Gemini CLI',
					description: '打开新的终端会话运行 Gemini CLI，自动发现用户级 Sealos Skill',
				},
				{
					number: '04',
					title: '直接发出部署或运维指令',
					description: '描述你想部署的应用或排查的问题，Gemini CLI 会通过 sealos-cli 完成执行与验证',
				},
			],
			verifyTip: '在 Gemini CLI 中让它检查当前项目的 Sealos 部署配置，即可确认 Skill 与 CLI 均已连通',
		},
		workflow: {
			request: '服务为什么一直在重启？帮我查 Sealos 日志定位原因并修复',
			steps: [
				{
					command: 'sealos-cli app status my-app --json',
					output: 'CrashLoopBackOff · restart count increased',
				},
				{
					command: 'sealos-cli app logs my-app --json',
					output: 'Configuration error found in latest container',
				},
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'Configuration updated · rollout healthy',
				},
			],
			resultLabel: '服务已恢复',
			result: 'Running · 健康检查通过',
			resultDetail: '从状态查询、容器日志分析到重新上线均在终端内闭环完成',
		},
		prompts: [
			{
				title: '终端一句上线',
				prompt: '把这个目录里的服务部署到 Sealos，并把公网访问地址和运行状态告诉我',
				outcome: '自动完成项目分析、构建部署与状态验证',
			},
			{
				title: '快速排查启动崩溃',
				prompt: '查看 my-app 在 Sealos 的工作负载状态和容器日志，找出 CrashLoopBackOff 原因',
				outcome: '获取结构化状态与日志证据，快速定位配置或端口问题',
			},
			{
				title: '指定工作区部署测试版',
				prompt: '把这个分支部署到 staging 工作区的 Sealos，不改动默认生产工作区',
				outcome: '通过 --workspace 隔离环境，并行交付测试版本',
			},
		],
		faqs: [
			{
				question: 'Gemini CLI 使用 sealos-cli 需要单独登录一次吗',
				answer: '不需要，sealos-cli 复用 Sealos 客户端的当前登录与工作区授权，无需在终端额外保存账号密钥',
			},
			{
				question: 'Gemini CLI 支持管理哪些 Sealos 资源',
				answer: '覆盖应用、项目、托管数据库（PostgreSQL / MySQL / MongoDB / Redis）、私有对象存储桶、AI Gateway 与网络资源',
			},
			{
				question: '如果执行失败，Gemini CLI 能看到具体原因吗',
				answer: '可以，sealos-cli 返回结构化结果与明确错误信息，方便 Gemini CLI 结合代码继续定位修复',
			},
		],
	},
	{
		slug: 'openclaw',
		name: 'OpenClaw',
		mark: 'OC',
		iconKey: 'openclaw',
		color: '#e34b4b',
		shortDescription: '通过通用 Skills 目录接入',
		category: '开源自主 Agent',
		integrationMode: 'generic-skills',
		integrationBadge: '通过通用 Skills 目录接入',
		lastModified: '2026-12-15T00:00:00Z',
		seo: {
			title: 'OpenClaw 连接 Sealos：通过通用 Skills 目录部署与运维 | Sealos Skills',
			description:
				'安装并打开 Sealos 客户端后，OpenClaw 可通过通用 Skills 目录接入 Sealos Skill 与 sealos-cli，无需配置 MCP，直接部署应用、创建数据库并受安全护栏保护',
			keywords: ['OpenClaw Sealos', 'OpenClaw Skills', 'OpenClaw 部署', 'sealos-cli', '通用 Skills 目录'],
		},
		hero: {
			headline: '让 OpenClaw 通过通用 Skills 目录直接操作 Sealos',
			lead: '安装并打开 Sealos 客户端后，OpenClaw 可读取用户级通用 Skills 目录中的 Sealos Skill 并调用 sealos-cli，无需配置 MCP，所有删除操作依然受客户端确认保护',
			highlights: ['通过通用 Skills 目录规范接入', '无需配置 MCP Server', '删除类操作必须经 Sealos 客户端确认'],
		},
		setup: {
			summary: 'OpenClaw 支持读取通用 Skills 目录，配合本机 Sealos 客户端即可安全地调用 sealos-cli 执行云端任务',
			steps: [
				{
					number: '01',
					title: '安装并打开 Sealos 客户端',
					description: '安装最新版 Sealos 客户端并登录账号，确保本地桥接与目标工作区已就绪',
				},
				{
					number: '02',
					title: '确认 Sealos Skill 已开启',
					description:
						'前往「设置 → 连接 → 外部 Agent → Sealos Skill」，开启后会同步写入用户级通用 Skills 目录与 sealos-cli',
				},
				{
					number: '03',
					title: '确认 OpenClaw 加载通用 Skills 目录',
					description: '检查 OpenClaw 的 Skills 加载路径已包含用户级通用 Skills 目录，并刷新会话上下文',
				},
				{
					number: '04',
					title: '在 OpenClaw 中下达云端任务',
					description:
						'直接告诉 OpenClaw 部署应用、创建数据库或查看日志，它会自动遵循 Sealos Skill 边界调用 CLI',
				},
			],
			verifyTip: '可在 OpenClaw 会话中让它列出当前已加载的 Skills 并运行 sealos-cli project inspect 验证连通',
		},
		workflow: {
			request: '把这个项目部署到 Sealos，顺便帮我检查健康状态并返回访问地址',
			steps: [
				{ command: 'sealos-cli project inspect --json', output: 'Web service · port 3000 · runtime detected' },
				{
					command: 'sealos-cli skills guide first-deploy',
					output: 'Workspace preflight & safety guardrails ready',
				},
				{
					command: "sealos-cli app deploy --input '<json>' --json",
					output: 'Rollout complete · health check passed',
				},
			],
			resultLabel: '部署完成',
			result: 'https://my-app.sealos.run',
			resultDetail: 'OpenClaw 通过 sealos-cli 完成部署并返回实时验证结果',
		},
		prompts: [
			{
				title: '自主完成项目上线',
				prompt: '使用 Sealos Skill 把当前项目部署到 Sealos，并把公网地址和状态汇报给我',
				outcome: '通过标准 CLI 通道完成构建上线与可达性验证',
			},
			{
				title: '巡检线上应用状态',
				prompt: '检查当前 Sealos 工作区里 my-app 的运行状态和最近日志，有异常给我定位报告',
				outcome: '读取真实运行状态与日志，输出带证据的巡检摘要',
			},
			{
				title: '按需创建托管数据库',
				prompt: '为当前服务创建一个 PostgreSQL 数据库并注入连接信息，不要在回复中打印明文密码',
				outcome: '数据库自动就绪且凭据按 CLI 规则脱敏保护',
			},
		],
		faqs: [
			{
				question: 'OpenClaw 是如何识别 Sealos Skill 的',
				answer: 'OpenClaw 通过通用 Skills 目录接入 Sealos Skill，不依赖专用插件，只需确保 Sealos 客户端开启该能力且 OpenClaw 读取通用 Skills 目录',
			},
			{
				question: '把云端能力交给 OpenClaw 后，安全边界怎么保证',
				answer: 'CLI 通过 Sealos 客户端本地桥接访问当前授权工作区，所有删除应用、数据库、存储桶或 Key 的操作都会在客户端弹窗等待你确认，超时或拒绝都不会执行',
			},
			{
				question: '如果我想在云端长期托管 OpenClaw 本身呢',
				answer: 'Sealos 应用商店也提供 OpenClaw 一键持久化部署模板，你可以同时在云端托管 OpenClaw 并用 Sealos Skills 管理其他应用',
			},
		],
	},
];

const SKILLS_AGENT_MAP = new Map<string, SkillsAgentEntry>(SKILLS_AGENT_ENTRIES.map((entry) => [entry.slug, entry]));

export function getSkillsAgentBySlug(slug: string): SkillsAgentEntry | undefined {
	return SKILLS_AGENT_MAP.get(slug.trim().toLowerCase());
}

export function getRelatedSkillsAgents(slug: string): ReadonlyArray<SkillsAgentEntry> {
	return SKILLS_AGENT_ENTRIES.filter((entry) => entry.slug !== slug);
}
