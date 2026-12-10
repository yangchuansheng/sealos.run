import type { Metadata } from 'next';
import { ZEABUR_CREDIT_CNY, ZEABUR_INVITE_BONUS_CNY } from '@/libs/pricing/migrate-from-zeabur';
import { formatCny } from '@/libs/pricing/payg-prices';
import { calculateRemoteDesktopCost, getNetworkPricePerGiB } from '@/libs/pricing/remote-desktop';
import {
	ORGANIZATION_SAME_AS,
	SITE_NAME,
	SITE_URL,
	USE_CASES_PATH,
	UU_REMOTE_ALTERNATIVE_CANONICAL_URL,
	UU_REMOTE_ALTERNATIVE_DISCLAIMER,
	UU_REMOTE_ALTERNATIVE_PATH,
} from '@/libs/seo/ad-use-cases';
import { buildBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL } from '@/libs/seo/site';
import type { TopicPageConfig } from '../../_shared/types';

const RUSTDESK_TEMPLATE_URL = 'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Drustdesk';
const CROSSDESK_TEMPLATE_URL = 'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Dcrossdesk';

const REGION_ID = 'bja' as const;
const rustdeskBja = calculateRemoteDesktopCost('rustdesk-relay', REGION_ID);
const crossdeskBja = calculateRemoteDesktopCost('crossdesk-server', REGION_ID);

const rustdeskMonthly = formatCny(rustdeskBja.monthlyTotal);
const rustdeskComputeStorage = formatCny(rustdeskBja.computeAndStorageMonthly);
const rustdeskPort = formatCny(rustdeskBja.portMonthly);
const rustdeskPorts = rustdeskBja.preset.ports;
const rustdeskStorage = rustdeskBja.preset.storageLabel;

const crossdeskMonthly = formatCny(crossdeskBja.monthlyTotal);
const crossdeskComputeStorage = formatCny(crossdeskBja.computeAndStorageMonthly);
const crossdeskPort = formatCny(crossdeskBja.portMonthly);
const crossdeskPorts = crossdeskBja.preset.ports;
const crossdeskStorage = crossdeskBja.preset.storageLabel;

const regionLabel = rustdeskBja.regionLabel;
const regionFullLabel = rustdeskBja.regionFullLabel;
const minPorts = Math.min(rustdeskPorts, crossdeskPorts);
const maxPorts = Math.max(rustdeskPorts, crossdeskPorts);
const sharedPortsText = minPorts === maxPorts ? `${minPorts}` : `${minPorts}–${maxPorts}`;
const minMonthly = formatCny(Math.min(rustdeskBja.monthlyTotal, crossdeskBja.monthlyTotal));
const maxMonthly = formatCny(Math.max(rustdeskBja.monthlyTotal, crossdeskBja.monthlyTotal));
const sharedStorageText =
	rustdeskStorage === crossdeskStorage
		? `${rustdeskStorage} 持久卷`
		: `${rustdeskStorage} / ${crossdeskStorage} 持久卷`;

const trafficPerGiB = formatCny(getNetworkPricePerGiB(REGION_ID));

export const UU_REMOTE_ALTERNATIVE_META = {
	title: 'UU 远程开源替代：RustDesk 与 CrossDesk 自建对比 | Sealos',
	description: `想寻找 UU 远程的开源自建替代方案？从客户端形态、服务端架构（hbbs/hbbr vs 信令/Coturn/Web 后台）、公网端口与按量费用全面对比 RustDesk 与 CrossDesk，在 Sealos 领 ¥${ZEABUR_CREDIT_CNY} 体验金先用两台设备实测。`,
	datePublished: '2026-12-07',
	dateModified: '2026-12-10',
} as const;

export const UU_REMOTE_ALTERNATIVE_PAGE_CONFIG: TopicPageConfig = {
	hero: {
		breadcrumbLabel: 'UU 远程开源替代选型',
		eyebrow: 'UU 远程开源替代选型',
		h1Lead: '寻找 UU 远程替代？',
		h1Accent: '看看两种开源自建路径',
		subtitle:
			'想把远控服务端与设备连接握在自己手里？按设备系统、接入方式、是否需要 Web 后台和长期维护工作，对比 RustDesk 与 CrossDesk 的 Sealos 一键部署方案。',
		primaryCta: {
			label: '对比 RustDesk 与 CrossDesk ↓',
			href: '#comparison',
			trackEvent: 'cta_click',
			trackLabel: 'uu_alt_hero_compare',
		},
		secondaryCta: {
			label: '一键部署 RustDesk 试测',
			href: RUSTDESK_TEMPLATE_URL,
			external: true,
			trackEvent: 'template_click',
			trackLabel: 'uu_alt_hero_rustdesk',
			templateSlug: 'rustdesk',
		},
		rewardBadge: `首登实名送 ¥${ZEABUR_CREDIT_CNY} · 邀好友各得 ¥${ZEABUR_INVITE_BONUS_CNY} · ${regionLabel}含 ${sharedPortsText} 端口预估 ${minMonthly}–${maxMonthly}/月起（不含中继流量）`,
		highlights: ['开源协议透明', '私有中继可控', '按秒计费随时停机'],
		architecture: {
			sourceLabel: '你的远控设备',
			sourceHint: 'Windows / macOS / Linux / 移动',
			workspaceTitle: 'Sealos Cloud 自建中继',
			workspaceBadge: '两条开源路线',
			nodes: [
				{
					step: '01',
					title: 'RustDesk 路线',
					detail: 'hbbs 会合 + hbbr 中继，单容器架构精简易维护',
				},
				{
					step: '02',
					title: 'CrossDesk 路线',
					detail: 'WSS 信令 + Coturn 中继 + 内置 Web 管理后台',
				},
				{
					step: '03',
					title: '实机两台验收',
					detail: '领体验金先测连通、延迟与画质，再定长期方案',
				},
			],
		},
	},
	highlights: {
		heading: '换用开源自建远控前，先看清这三个维度',
		subtitle: '设备生态、服务端形态与运维边界决定哪一条路线更贴合你的真实场景。',
		items: [
			{
				number: '01',
				title: '先看自己的设备和网络场景',
				description:
					'把要访问的操作系统（Windows / macOS / Linux / 移动端）和控制端列清楚，优先核对受控端准备流程、网络 NAT 限制与实际画面流畅度。',
			},
			{
				number: '02',
				title: '比较两种服务端结构差异',
				description:
					'RustDesk 模板侧重轻量的 ID/会合与中继，客户端填地址、端口和公钥即可；CrossDesk 模板内置 WSS 信令、Coturn TURN 中继和 Web 管理后台，适合需要网页查看在线设备与风控管理的小团队。',
			},
			{
				number: '03',
				title: '把自建费用与维护边界算清楚',
				description:
					'自建方案需要承担云端算力、端口与中继流量费用，并自行管理设备授权和版本更新。先用两台自己的设备领体验金实测，再决定长期使用的路线。',
			},
		],
	},
	comparison: {
		id: 'comparison',
		heading: 'RustDesk 与 CrossDesk 开源自建路线对比',
		subtitle: '两条路线均已在 Sealos 应用商店提供官方一键部署模板，按需挑选并直接实测。',
		cards: [
			{
				id: 'rustdesk',
				title: 'RustDesk',
				badge: 'AGPL-3.0 · 单容器极简',
				architecture: 'hbbs 会合 + hbbr 中继',
				summary: '适合追求单容器轻量稳定、更低算力占用与全平台桌面/移动端客户端接入的个人开发者与多设备用户。',
				highlighted: true,
				primaryCta: {
					label: '一键部署 RustDesk',
					href: RUSTDESK_TEMPLATE_URL,
					external: true,
					trackEvent: 'template_click',
					trackLabel: 'uu_alt_card_rustdesk',
					templateSlug: 'rustdesk',
				},
				secondaryCta: {
					label: '查看接入指南',
					href: '/products/app-store/rustdesk',
					trackEvent: 'cta_click',
					trackLabel: 'uu_alt_card_rustdesk_detail',
				},
			},
			{
				id: 'crossdesk',
				title: 'CrossDesk',
				badge: 'LGPL-3.0 · 含 Web 后台',
				architecture: 'WSS 信令 + Coturn 中继 + Web 管理后台',
				summary: '适合需要 Web 管理后台查看在线设备、会话与风控规则，或希望支持浏览器参与远控的小团队。',
				primaryCta: {
					label: '一键部署 CrossDesk',
					href: CROSSDESK_TEMPLATE_URL,
					external: true,
					trackEvent: 'template_click',
					trackLabel: 'uu_alt_card_crossdesk',
					templateSlug: 'crossdesk',
				},
				secondaryCta: {
					label: '查看接入指南',
					href: '/products/app-store/crossdesk',
					trackEvent: 'cta_click',
					trackLabel: 'uu_alt_card_crossdesk_detail',
				},
			},
		],
		table: {
			dimensionHeader: '对比维度',
			caption: 'RustDesk 与 CrossDesk 两种开源远程桌面自建方案详细对比',
			columns: [
				{ label: 'RustDesk（开源轻量路线）', badge: '单容器极简', highlighted: true },
				{ label: 'CrossDesk（开源信令 + 后台路线）' },
			],
			rows: [
				{
					dimension: '开源协议与服务端组件',
					cells: [
						'AGPL-3.0；单容器运行 hbbs 会合 + hbbr 中继',
						'LGPL-3.0；CrossDesk 信令服务端 + Coturn STUN/TURN 边车',
					],
				},
				{
					dimension: '接入配置方式',
					cells: [
						'客户端填写 TCP 网关、分配端口与服务端公钥',
						'通过 HTTPS 管理后台与客户端指引接入；浏览器远控需先配好受控端',
					],
				},
				{
					dimension: 'Web 管理后台',
					cells: [
						{ text: '无独立 Web 控制台，偏极简私有中继', tone: 'neutral' },
						'内置 HTTPS /admin 后台，可查看在线设备、会话与风控规则',
					],
				},
				{
					dimension: '持久化内容',
					cells: [
						`${rustdeskStorage} 持久卷保存 /data（Ed25519 密钥对与元数据）`,
						`${crossdeskStorage} 持久卷保存 SQLite 设备数据、证书与 TURN 密钥（登录态存内存）`,
					],
				},
				{
					dimension: `${regionLabel}预估月费（按默认配置，不含中继流量）`,
					cells: [
						`预估 ${rustdeskMonthly}/月（算力存储 ${rustdeskComputeStorage} + ${rustdeskPorts} 端口 ${rustdeskPort}）`,
						`预估 ${crossdeskMonthly}/月（算力存储 ${crossdeskComputeStorage} + ${crossdeskPorts} 端口 ${crossdeskPort}；可按需调配额）`,
					],
				},
				{
					dimension: '更适合谁',
					cells: [
						'个人/极客、多台自有设备日常稳定远控、偏好单容器极简架构与成熟全平台客户端',
						'需要集中查看设备在线状态、管理后台或浏览器端接入的小团队',
					],
				},
			],
		},
	},
	steps: {
		id: 'steps',
		heading: '三步选定并实测你的自建远控路线',
		subtitle: '不用靠猜测拍板，领体验金用两台真实设备跑一轮即可确认。',
		ariaLabel: '三步选定并实测你的自建远控路线',
		steps: [
			{
				stepNumber: '01',
				title: '列清设备与控制端需求',
				summary: '确认操作系统、是否需要 Web 后台和网络条件。',
			},
			{
				stepNumber: '02',
				title: '选定 RustDesk 或 CrossDesk 路径',
				summary: '对照服务端结构、资源费用与客户端配置方式。',
			},
			{
				stepNumber: '03',
				title: '用两台设备完成实测',
				summary: '连接两台自有设备，实测延迟、画质与中继消耗。',
			},
		],
	},
	checklist: {
		title: '开源远控选型 6 项验收清单',
		subtitle: '在正式推广给更多设备或团队成员前，逐项核对运行与运维边界。',
		items: [
			'设备系统与客户端版本匹配',
			'受控端安装与授权方式可接受',
			'公司/家庭实际网络下可连通',
			'端口与中继流量费用在预算内',
			'公钥或后台管理员口令有保管方式',
			'版本升级与日常运维有人负责',
		],
	},
	pricing: {
		id: 'pricing',
		heading: '两条路线的按量费用透明对照',
		subtitle: `统一按模板默认资源配置估算${regionFullLabel} 720 小时/月费用。`,
		creditBanner: `首登实名送 ¥${ZEABUR_CREDIT_CNY} 体验金 · 邀好友各得 ¥${ZEABUR_INVITE_BONUS_CNY} · 暂停实例即停算力与端口扣费`,
		cards: [
			{
				id: 'rustdesk-relay',
				badge: '单容器轻量算力',
				title: rustdeskBja.preset.label,
				specSummary: rustdeskBja.preset.specSummary,
				monthlyAmountCny: rustdeskBja.monthlyTotal,
				dailyAmountCny: rustdeskBja.dailyAverage,
				creditCoverageText: `¥${ZEABUR_CREDIT_CNY} 体验金约覆盖 ${rustdeskBja.creditCoverageDays} 天`,
				highlighted: true,
				breakdown: [
					{
						label: `算力 + ${rustdeskStorage} 持久卷（720h/月）`,
						value: `预估 ${rustdeskComputeStorage}/月`,
					},
					{ label: `${rustdeskPorts} 个公网端口（720h/月）`, value: `预估 ${rustdeskPort}/月` },
					{ label: '中继出网流量（直连不计费）', value: `${trafficPerGiB}/GiB 另计` },
				],
				note: `单容器算力与存储占用更轻，默认模板包含核心客户端与可选 WebSocket 共 ${rustdeskPorts} 个公网端口；仅用原生客户端时可在控制台按需精简端口。`,
			},
			{
				id: 'crossdesk-server',
				badge: '含 Coturn + Web 后台',
				title: crossdeskBja.preset.label,
				specSummary: crossdeskBja.preset.specSummary,
				monthlyAmountCny: crossdeskBja.monthlyTotal,
				dailyAmountCny: crossdeskBja.dailyAverage,
				creditCoverageText: `¥${ZEABUR_CREDIT_CNY} 体验金约覆盖 ${crossdeskBja.creditCoverageDays} 天`,
				breakdown: [
					{
						label: `信令 + Coturn 算力与 ${crossdeskStorage} 存储`,
						value: `预估 ${crossdeskComputeStorage}/月`,
					},
					{ label: `${crossdeskPorts} 个公网端口（720h/月）`, value: `预估 ${crossdeskPort}/月` },
					{ label: '中继出网流量（按实际消耗）', value: `${trafficPerGiB}/GiB 另计` },
				],
				note: '默认配额同时覆盖 WSS 信令与 Coturn 边车，可在控制台按实际在线设备规模调低或调高资源配额。',
			},
		],
		trafficNote: `两套方案的中继出网流量均按${regionLabel} ${trafficPerGiB}/GiB 另计，直连打洞成功时不走云服务器中继。`,
		footnote: `以上为${regionFullLabel}按模板默认资源配置计算的按量预估价（含算力、${sharedStorageText}与 ${sharedPortsText} 个公网端口），不含实际公网中继流量（${trafficPerGiB}/GiB 按实际消耗另计）；暂停实例即停止算力与端口扣费，可在控制台按实际并发调低或调高资源配额，最终以控制台账单为准。`,
		links: [
			{
				label: '查看按量计费与区域单价',
				href: '/pricing/payg',
				trackEvent: 'cta_click',
				trackLabel: 'uu_alt_pricing_payg',
			},
		],
	},
	faq: {
		heading: '常见问题',
		subtitle: '关于适用人群、两条路线怎么挑、费用构成与迁移兼容性的解答。',
		items: [
			{
				question: '这两种开源自建方案适合谁？',
				answer: '适合希望把远控中继和数据留在自有云环境、并愿意完成一次客户端配置和日常维护的个人开发者或小团队。',
			},
			{
				question: 'RustDesk 和 CrossDesk 应该先试哪一个？',
				answer: '偏好极简单容器服务端和成熟全平台客户端生态，优先试 RustDesk；如果需要网页管理后台查看设备列表、风控规则、浏览器参与远控或更少默认端口数，再对比 CrossDesk。',
			},
			{
				question: '开源自建远控总共会有哪些开支？',
				answer: `主要是云端算力、${sharedStorageText}、${sharedPortsText} 个公网端口以及走中继时产生的出网流量（${trafficPerGiB}/GiB）；不用时暂停实例即可停止算力与端口扣费。`,
			},
			{
				question: '可以直接把原有商业远控的账号和设备列表导进来吗？',
				answer: '不行。RustDesk 和 CrossDesk 各自使用独立的开源协议和客户端接入方式，需要在受控设备上安装对应客户端并重新绑定你的自建服务端。',
			},
		],
	},
	bottomCta: {
		headingPrefix: '首登送 ',
		headingHighlight: `¥${ZEABUR_CREDIT_CNY} 体验金`,
		headingSuffix: '，选一条路线先用两台设备实测',
		disclaimer: UU_REMOTE_ALTERNATIVE_DISCLAIMER,
		primaryCta: {
			label: '一键部署 RustDesk',
			href: RUSTDESK_TEMPLATE_URL,
			external: true,
			trackEvent: 'template_click',
			trackLabel: 'uu_alt_bottom_rustdesk',
			templateSlug: 'rustdesk',
		},
		secondaryCta: {
			label: '一键部署 CrossDesk',
			href: CROSSDESK_TEMPLATE_URL,
			external: true,
			trackEvent: 'template_click',
			trackLabel: 'uu_alt_bottom_crossdesk',
			templateSlug: 'crossdesk',
		},
	},
};

export function buildUuRemoteAlternativeMetadata(isIndexableLocale: boolean): Metadata {
	const dateUpdateMeta = buildBaiduDateUpdateMeta(UU_REMOTE_ALTERNATIVE_META.dateModified);
	return {
		metadataBase: new URL(SITE_URL),
		title: UU_REMOTE_ALTERNATIVE_META.title,
		description: UU_REMOTE_ALTERNATIVE_META.description,
		alternates: {
			canonical: UU_REMOTE_ALTERNATIVE_PATH,
			languages: {
				'zh-CN': UU_REMOTE_ALTERNATIVE_PATH,
				zh: UU_REMOTE_ALTERNATIVE_PATH,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			url: UU_REMOTE_ALTERNATIVE_CANONICAL_URL,
			title: UU_REMOTE_ALTERNATIVE_META.title,
			description: UU_REMOTE_ALTERNATIVE_META.description,
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title: UU_REMOTE_ALTERNATIVE_META.title,
			description: UU_REMOTE_ALTERNATIVE_META.description,
			images: [DEFAULT_OG_IMAGE_URL],
		},
		robots: {
			index: isIndexableLocale,
			follow: true,
			googleBot: {
				index: isIndexableLocale,
				follow: true,
				'max-image-preview': 'large',
				'max-snippet': -1,
				'max-video-preview': -1,
			},
		},
		...(dateUpdateMeta ? { other: dateUpdateMeta } : {}),
	};
}

export function buildUuRemoteAlternativeJsonLd() {
	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'Organization',
				'@id': `${SITE_URL}/#organization`,
				name: SITE_NAME,
				url: SITE_URL,
				logo: `${SITE_URL}/favicon/favicon-96x96.png`,
				sameAs: [...ORGANIZATION_SAME_AS],
			},
			{
				'@type': 'WebPage',
				'@id': `${UU_REMOTE_ALTERNATIVE_CANONICAL_URL}#webpage`,
				url: UU_REMOTE_ALTERNATIVE_CANONICAL_URL,
				name: UU_REMOTE_ALTERNATIVE_META.title,
				description: UU_REMOTE_ALTERNATIVE_META.description,
				disambiguatingDescription: UU_REMOTE_ALTERNATIVE_DISCLAIMER,
				inLanguage: 'zh-CN',
				datePublished: UU_REMOTE_ALTERNATIVE_META.datePublished,
				dateModified: UU_REMOTE_ALTERNATIVE_META.dateModified,
				isPartOf: { '@id': `${SITE_URL}/#website` },
				about: { '@id': `${SITE_URL}/#organization` },
			},
			{
				'@type': 'BreadcrumbList',
				'@id': `${UU_REMOTE_ALTERNATIVE_CANONICAL_URL}#breadcrumb`,
				itemListElement: [
					{
						'@type': 'ListItem',
						position: 1,
						name: '首页',
						item: SITE_URL,
					},
					{
						'@type': 'ListItem',
						position: 2,
						name: '使用场景',
						item: `${SITE_URL}${USE_CASES_PATH}`,
					},
					{
						'@type': 'ListItem',
						position: 3,
						name: 'UU 远程开源替代选型',
						item: UU_REMOTE_ALTERNATIVE_CANONICAL_URL,
					},
				],
			},
			{
				'@type': 'FAQPage',
				'@id': `${UU_REMOTE_ALTERNATIVE_CANONICAL_URL}#faq`,
				mainEntity: UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.faq.items.map((faq) => ({
					'@type': 'Question',
					name: faq.question,
					acceptedAnswer: {
						'@type': 'Answer',
						text: faq.answer,
					},
				})),
			},
		],
	};
}
