import type { Metadata } from 'next';
import { ZEABUR_CREDIT_CNY, ZEABUR_INVITE_BONUS_CNY } from '@/libs/pricing/migrate-from-zeabur';
import { formatCny } from '@/libs/pricing/payg-prices';
import { calculateRemoteDesktopCost, getNetworkPricePerGiB } from '@/libs/pricing/remote-desktop';
import {
	ORGANIZATION_SAME_AS,
	REMOTE_SELF_HOSTED_CANONICAL_URL,
	REMOTE_SELF_HOSTED_DISCLAIMER,
	REMOTE_SELF_HOSTED_PATH,
	SITE_NAME,
	SITE_URL,
	USE_CASES_PATH,
	UU_REMOTE_ALTERNATIVE_PATH,
} from '@/libs/seo/ad-use-cases';
import { buildBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL } from '@/libs/seo/site';
import type { TopicPageConfig } from '../../_shared/types';

const RUSTDESK_TEMPLATE_URL = 'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Drustdesk';

const REGION_ID = 'bja' as const;
const rustdeskBja = calculateRemoteDesktopCost('rustdesk-relay', REGION_ID);
const rustdeskMonthly = formatCny(rustdeskBja.monthlyTotal);
const rustdeskComputeStorage = formatCny(rustdeskBja.computeAndStorageMonthly);
const rustdeskPort = formatCny(rustdeskBja.portMonthly);
const rustdeskPorts = rustdeskBja.preset.ports;
const rustdeskStorage = rustdeskBja.preset.storageLabel;
const regionLabel = rustdeskBja.regionLabel;
const regionFullLabel = rustdeskBja.regionFullLabel;
const trafficPerGiB = formatCny(getNetworkPricePerGiB(REGION_ID));

export const REMOTE_SELF_HOSTED_META = {
	title: '自建开源远程桌面服务端 — 从 RustDesk 部署到首次连接 | Sealos',
	description: `在 Sealos 一键部署开源远程桌面服务端（RustDesk hbbs 会合 + hbbr 中继），持久化密钥与 TCP 网关自动就绪；${regionLabel}含 ${rustdeskPorts} 个公网端口预估 ${rustdeskMonthly}/月起，首登实名送 ¥${ZEABUR_CREDIT_CNY} 体验金，按步骤完成客户端接入与首次连接。`,
	datePublished: '2026-12-07',
	dateModified: '2026-12-07',
} as const;

export const REMOTE_SELF_HOSTED_PAGE_CONFIG: TopicPageConfig = {
	hero: {
		breadcrumbLabel: '开源远程桌面自建',
		eyebrow: '开源远控自建',
		h1Lead: '自建开源远程桌面',
		h1Accent: '从服务端到首次连接',
		subtitle:
			'不用买整台云服务器手工配 Docker 与防火墙。在 Sealos 一键拉起 RustDesk 会合与中继服务端，拿到网关地址、端口与公钥，5 分钟连通你自己的两台设备。',
		primaryCta: {
			label: '在 Sealos 一键部署 RustDesk',
			href: RUSTDESK_TEMPLATE_URL,
			external: true,
			trackEvent: 'template_click',
			trackLabel: 'remote_self_hosted_hero_rustdesk',
			templateSlug: 'rustdesk',
		},
		secondaryCta: {
			label: '查看 RustDesk 模板详情与参数',
			href: '/products/app-store/rustdesk',
			trackEvent: 'cta_click',
			trackLabel: 'remote_self_hosted_hero_detail',
		},
		rewardBadge: `首登实名送 ¥${ZEABUR_CREDIT_CNY} · 邀好友各得 ¥${ZEABUR_INVITE_BONUS_CNY} · ${regionLabel}含 ${rustdeskPorts} 端口预估 ${rustdeskMonthly}/月起（不含中继流量）`,
		highlights: ['hbbs 会合 + hbbr 中继', '密钥持久化不丢失', '按量计费随时启停'],
		architecture: {
			sourceLabel: '你的两台远控设备',
			sourceHint: '控制端 + 被控端',
			workspaceTitle: 'Sealos Cloud（RustDesk 服务端）',
			workspaceBadge: '一键模板',
			nodes: [
				{
					step: '01',
					title: 'hbbs / hbbr 服务端',
					detail: '负责设备 ID 会合与受限网络中继转发',
				},
				{
					step: '02',
					title: '持久卷 /data',
					detail: '持久保存 Ed25519 密钥对与服务端元数据',
				},
				{
					step: '03',
					title: 'TCP 网关端口',
					detail: `自动分配 ${rustdeskPorts} 个公网端口接入客户端`,
				},
			],
		},
	},
	highlights: {
		heading: '自建远控服务端，先把这三件事理清',
		subtitle: '分清云端与设备端职责、保存关键凭证，并提前看清端口与中继流量费用结构。',
		items: [
			{
				number: '01',
				title: '先分清服务端与客户端',
				description:
					'客户端安装在控制端和被控设备上，服务端负责 ID 会合（hbbs）与受限网络中继（hbbr）。云端实例启动后，还要把网关信息填进客户端，远程会话才能走通。',
			},
			{
				number: '02',
				title: '把网关地址、端口与公钥留清楚',
				description: `从服务端运行日志复制 id_ed25519 公钥并记录 TCP 网关与 ${rustdeskPorts} 个公网端口，给两台设备配置一致的服务端信息；设备访问口令与权限按个人或团队规范妥善保管。`,
			},
			{
				number: '03',
				title: '把持续运行、中继流量与维护一起算',
				description: `自建远控除了持续运行的算力与 ${rustdeskPorts} 个公网端口，在跨网直连受限时还会产生中继出网流量（${trafficPerGiB}/GiB）。先用自己的两台设备实测连通与清晰度，再决定接入范围。`,
			},
		],
	},
	steps: {
		id: 'steps',
		heading: '三步完成 RustDesk 服务端部署与首次连接',
		subtitle: '全程无需手写 Docker Compose 或配置宿主机防火墙。',
		ariaLabel: '三步完成 RustDesk 服务端部署与首次连接',
		steps: [
			{
				stepNumber: '01',
				title: '准备两台设备',
				summary: '安装 RustDesk 客户端，确认受控端系统远控与录屏权限。',
			},
			{
				stepNumber: '02',
				title: '在 Sealos 部署会合与中继',
				summary: '一键部署模板，等待运行就绪并记录网关、端口与公钥。',
			},
			{
				stepNumber: '03',
				title: '填信息完成首次连接',
				summary: '两台设备填入同一服务端信息，测试直连与受限网络中继。',
			},
		],
	},
	checklist: {
		title: '首次连接 6 项验收清单',
		subtitle: '部署完成后按清单逐项勾选，确保在家庭、公司和受限网络下都稳定连通。',
		items: [
			'两端已安装 RustDesk 客户端',
			'受控端系统远控权限已开启',
			'服务端工作负载运行正常',
			'TCP 网关地址、端口与公钥已记录',
			'两台设备已配置同一服务端',
			'直连与受限网络中继已实测',
		],
	},
	pricing: {
		id: 'pricing',
		heading: '算力、端口与中继流量透明核算',
		subtitle: `按模板默认资源配置估算${regionFullLabel} 720 小时/月费用，不隐藏端口费用。`,
		creditBanner: `首登实名送 ¥${ZEABUR_CREDIT_CNY} 体验金（约覆盖 ${rustdeskBja.creditCoverageDays} 天常驻）· 邀好友各得 ¥${ZEABUR_INVITE_BONUS_CNY}`,
		cards: [
			{
				id: 'rustdesk-relay',
				badge: '官方模板默认配置',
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
					{ label: '跨网受限走中继的出网流量', value: `${trafficPerGiB}/GiB（按实际消耗另计）` },
				],
				note: '打洞直连成功时画面流量不经过云服务器，不消耗中继出网流量；不用时暂停实例即停止算力与端口扣费。',
			},
		],
		trafficNote: `中继流量按实际出网消耗计费（${regionLabel} ${trafficPerGiB}/GiB），直连成功时不产生中继流量费。`,
		footnote: `以上为${regionFullLabel}按模板默认资源配置计算的按量预估价（含算力、${rustdeskStorage} 持久卷与 ${rustdeskPorts} 个公网端口），不含实际公网中继流量（${trafficPerGiB}/GiB 按实际消耗另计）；暂停实例即停止算力与端口扣费，可在控制台按实际并发调低或调高资源配额，最终以控制台账单为准。`,
		links: [
			{
				label: '查看按量计费与区域单价',
				href: '/pricing/payg',
				trackEvent: 'cta_click',
				trackLabel: 'remote_self_hosted_pricing_payg',
			},
			{
				label: '查看 RustDesk 模板参数详情',
				href: '/products/app-store/rustdesk',
				trackEvent: 'cta_click',
				trackLabel: 'remote_self_hosted_pricing_detail',
			},
		],
	},
	faq: {
		heading: '常见问题',
		subtitle: '关于客户端配置、连通性验证、直连与中继计费以及日常维护的解答。',
		items: [
			{
				question: '自建服务端后，设备端还要操作吗？',
				answer: '需要。每台使用自建服务的控制端和被控设备，都要安装 RustDesk 客户端并填入相同的 TCP 网关地址、端口与公钥。',
			},
			{
				question: '怎样判断服务端已经真正部署成功？',
				answer: '除了控制台工作负载处于运行状态，还应完成一次两台设备的真实远控连接；如果常在受限网络使用，建议切到手机热点再测试一次中继连通。',
			},
			{
				question: '直连和中继在费用上有什么区别？',
				answer: `两台设备打洞直连时流量不经过云服务器，仅产生基础算力、存储与端口费；当直连受限走 hbbr 中继时，中继出网流量按实际消耗（${trafficPerGiB}/GiB）另计。`,
			},
			{
				question: '后续日常需要维护什么？',
				answer: '密钥与元数据已通过持久卷挂载在 /data，重启不会丢失；日常主要关注资源用量、设备授权，以及需要升级镜像或扩容时在 Canvas 中直接调整配置。',
			},
		],
	},
	bottomCta: {
		headingPrefix: '首登领 ',
		headingHighlight: `¥${ZEABUR_CREDIT_CNY} 体验金`,
		headingSuffix: '，5 分钟自建私有远控中继',
		disclaimer: REMOTE_SELF_HOSTED_DISCLAIMER,
		primaryCta: {
			label: '一键部署 RustDesk 服务端',
			href: RUSTDESK_TEMPLATE_URL,
			external: true,
			trackEvent: 'template_click',
			trackLabel: 'remote_self_hosted_bottom_rustdesk',
			templateSlug: 'rustdesk',
		},
		secondaryCta: {
			label: '对比 RustDesk 与 CrossDesk',
			href: UU_REMOTE_ALTERNATIVE_PATH,
			trackEvent: 'cta_click',
			trackLabel: 'remote_self_hosted_bottom_compare',
		},
	},
};

export function buildRemoteSelfHostedMetadata(isIndexableLocale: boolean): Metadata {
	const dateUpdateMeta = buildBaiduDateUpdateMeta(REMOTE_SELF_HOSTED_META.dateModified);
	return {
		metadataBase: new URL(SITE_URL),
		title: REMOTE_SELF_HOSTED_META.title,
		description: REMOTE_SELF_HOSTED_META.description,
		alternates: {
			canonical: REMOTE_SELF_HOSTED_PATH,
			languages: {
				'zh-CN': REMOTE_SELF_HOSTED_PATH,
				zh: REMOTE_SELF_HOSTED_PATH,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			url: REMOTE_SELF_HOSTED_CANONICAL_URL,
			title: REMOTE_SELF_HOSTED_META.title,
			description: REMOTE_SELF_HOSTED_META.description,
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title: REMOTE_SELF_HOSTED_META.title,
			description: REMOTE_SELF_HOSTED_META.description,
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

export function buildRemoteSelfHostedJsonLd() {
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
				'@id': `${REMOTE_SELF_HOSTED_CANONICAL_URL}#webpage`,
				url: REMOTE_SELF_HOSTED_CANONICAL_URL,
				name: REMOTE_SELF_HOSTED_META.title,
				description: REMOTE_SELF_HOSTED_META.description,
				disambiguatingDescription: REMOTE_SELF_HOSTED_DISCLAIMER,
				inLanguage: 'zh-CN',
				datePublished: REMOTE_SELF_HOSTED_META.datePublished,
				dateModified: REMOTE_SELF_HOSTED_META.dateModified,
				isPartOf: { '@id': `${SITE_URL}/#website` },
				about: { '@id': `${SITE_URL}/#organization` },
			},
			{
				'@type': 'BreadcrumbList',
				'@id': `${REMOTE_SELF_HOSTED_CANONICAL_URL}#breadcrumb`,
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
						name: '开源远程桌面自建',
						item: REMOTE_SELF_HOSTED_CANONICAL_URL,
					},
				],
			},
			{
				'@type': 'FAQPage',
				'@id': `${REMOTE_SELF_HOSTED_CANONICAL_URL}#faq`,
				mainEntity: REMOTE_SELF_HOSTED_PAGE_CONFIG.faq.items.map((faq) => ({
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
