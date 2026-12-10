import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import faqStyles from '@/app/[locale]/(landing)/use-cases/deepseek-harness/sections/FaqAccordion.module.css';
import { ChevronDownIcon, ChevronRightIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import {
	buildDownloadsJsonLd,
	DOWNLOADS_CANONICAL_URL,
	DOWNLOADS_FAQS,
	DOWNLOADS_META,
	DOWNLOADS_PATH,
	SITE_NAME,
	SITE_URL,
} from '@/libs/seo/downloads';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, serializeJsonLd } from '@/libs/seo/site';
import {
	type DesktopReleaseInfo,
	formatReleaseDateZh,
	getDesktopReleaseInfo,
	getDirectDesktopDownloadItems,
} from '@/libs/utils/desktop-downloads';
import { cn } from '@/libs/utils/styling';
import { DownloadsPlatformCards } from './components/DownloadsPlatformCards';
import downloadStyles from './sections/DownloadContent.module.css';
import { appDownloadsEnabled } from './utils/download.config';

const geist = Geist({ subsets: ['latin'], display: 'swap' });

export const revalidate = 300;

const INSTALL_STEPS = [
	{
		step: '01',
		title: '下载并安装对应版本',
		description:
			'macOS 用户打开下载的 .dmg 文件，将 Sealos 拖入「应用程序」文件夹；Windows 用户双击 .exe 文件，按安装向导完成安装。',
	},
	{
		step: '02',
		title: '登录账号，领取 ¥10 首登体验金',
		description:
			'首次打开 Sealos Desktop 登录并完成实名认证，自动获赠 ¥10 永久有效体验金。云端资源按实际用量计费、无固定月租，不用时可随时暂停或释放。',
	},
	{
		step: '03',
		title: '连接本地项目，一句话完成部署',
		description:
			'打开你电脑中的代码目录或选择应用商店模板，告诉内置 Agent 你的需求，自动完成镜像构建、数据库创建、域名绑定与上线。',
	},
] as const;

const SYSTEM_REQUIREMENTS = [
	{
		label: 'macOS（Apple 芯片）',
		detail: '搭载 M1 / M2 / M3 / M4 等 Apple Silicon 芯片的 Mac，提供原生 ARM64 .dmg 安装包。',
	},
	{
		label: 'macOS（Intel 芯片）',
		detail: '搭载 Intel Core 处理器的 Mac，提供 x64 .dmg 安装包。',
	},
	{
		label: 'Windows',
		detail: 'Windows 10 / Windows 11（64 位），提供 .exe 安装程序。',
	},
	{
		label: 'Linux 与浏览器端',
		detail: 'Linux 桌面端暂未发布，可直接通过现代浏览器访问网页端控制台（cloud.sealos.run）。',
	},
	{
		label: '网络环境',
		detail: '需具备正常公网访问能力，用于登录账号、同步工作空间与连接云端部署环境。',
	},
] as const;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	const isIndexableLocale = getPrimaryLocale(locale) === 'zh';

	return {
		metadataBase: new URL(SITE_URL),
		title: DOWNLOADS_META.title,
		description: DOWNLOADS_META.description,
		keywords: [
			'Sealos Desktop 下载',
			'Sealos 下载',
			'Sealos 客户端',
			'Sealos Mac 下载',
			'Sealos Windows 下载',
			'Sealos 桌面端',
		],
		alternates: {
			canonical: DOWNLOADS_PATH,
			languages: {
				'zh-CN': DOWNLOADS_PATH,
				zh: DOWNLOADS_PATH,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			url: DOWNLOADS_CANONICAL_URL,
			title: DOWNLOADS_META.title,
			description: DOWNLOADS_META.description,
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title: DOWNLOADS_META.title,
			description: DOWNLOADS_META.description,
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
	};
}

export default async function DownloadsPage({ params }: { params: Promise<{ locale: string }> }) {
	const [{ locale }, releaseInfo] = await Promise.all([
		params,
		appDownloadsEnabled
			? getDesktopReleaseInfo()
			: Promise.resolve<DesktopReleaseInfo>({ downloads: {}, assets: {} }),
	]);
	const isZh = getPrimaryLocale(locale) === 'zh';
	const formattedDate = formatReleaseDateZh(releaseInfo.releaseDate);
	const jsonLd = buildDownloadsJsonLd({
		version: releaseInfo.version,
		releaseDate: formattedDate,
	});
	const directDownloads = getDirectDesktopDownloadItems(releaseInfo.downloads, appDownloadsEnabled);

	return (
		<div className={cn(geist.className, 'flex w-full flex-col bg-[#fafafa]')}>
			{isZh && (
				<script
					type='application/ld+json'
					// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data serialized with serializeJsonLd
					dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
				/>
			)}

			<section
				id='download'
				aria-labelledby='downloads-heading'
				className='relative isolate overflow-x-clip bg-[#fafafa]'
			>
				<div
					className={downloadStyles['heroGrid']}
					aria-hidden='true'
				/>
				<div className='relative mx-auto max-w-[1100px] px-6 pt-10 pb-16 lg:pt-14 lg:pb-20'>
					<nav
						aria-label='面包屑'
						className='flex flex-wrap items-center justify-center gap-1.5 text-xs text-zinc-400'
					>
						<Link
							href='/'
							className='hover:text-foreground transition-colors'
						>
							首页
						</Link>
						<Icon
							src={ChevronRightIcon}
							className='size-3 shrink-0 text-zinc-300'
							aria-hidden
						/>
						<span
							aria-current='page'
							className='text-zinc-500'
						>
							桌面端下载
						</span>
					</nav>

					<div className='mt-5 flex flex-wrap items-center justify-center gap-2'>
						{releaseInfo.version && (
							<span className='inline-flex items-center gap-1.5 rounded-full border border-zinc-200/90 bg-white px-3.5 py-1 text-xs font-medium text-zinc-700 shadow-[0_1px_2px_rgba(0,0,0,0.03)]'>
								<span
									aria-hidden='true'
									className='size-1.5 rounded-full bg-emerald-500'
								/>
								<span>最新正式版 v{releaseInfo.version}</span>
								{formattedDate && (
									<>
										<span
											aria-hidden='true'
											className='text-zinc-300'
										>
											·
										</span>
										<span className='text-zinc-500'>更新于 {formattedDate}</span>
									</>
								)}
							</span>
						)}
						<span className='inline-flex items-center gap-1.5 rounded-full border border-[#005bff]/20 bg-white/95 px-3.5 py-1 text-xs font-medium text-[#005bff] shadow-[0_1px_2px_rgba(0,91,255,0.06)]'>
							首次登录实名即赠 ¥10 体验金
						</span>
					</div>

					<h1
						id='downloads-heading'
						className='text-foreground mx-auto mt-6 max-w-3xl text-center text-[34px] leading-[1.2] font-semibold tracking-tight sm:text-[50px]'
					>
						{DOWNLOADS_META.h1}
					</h1>

					<p className='mx-auto mt-4 max-w-[680px] text-center text-base leading-relaxed text-[#737373] sm:text-lg'>
						{DOWNLOADS_META.lead}
					</p>

					<DownloadsPlatformCards
						releaseInfo={releaseInfo}
						enabled={appDownloadsEnabled}
					/>
				</div>
			</section>

			<section
				id='install-guide'
				aria-labelledby='install-guide-heading'
				className='border-t border-zinc-200/70 bg-white py-16 lg:py-20'
			>
				<div className='mx-auto max-w-[1060px] px-6'>
					<div className='mx-auto max-w-2xl text-center'>
						<h2
							id='install-guide-heading'
							className='text-foreground text-2xl leading-tight font-semibold tracking-tight sm:text-[32px]'
						>
							3 步完成安装与首次部署
						</h2>
						<p className='mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base'>
							从下载安装包到拿到可访问的公网 HTTPS 地址，无需手工配置服务器与集群。
						</p>
					</div>

					<ol className='mt-10 grid grid-cols-1 gap-5 md:grid-cols-3'>
						{INSTALL_STEPS.map((item) => (
							<li
								key={item.step}
								className='rounded-2xl border border-zinc-200/80 bg-[#fafafa] p-6'
							>
								<span className='inline-flex font-mono text-xs font-semibold text-[#005bff]'>
									STEP {item.step}
								</span>
								<h3 className='text-foreground mt-2.5 text-base font-semibold'>{item.title}</h3>
								<p className='mt-2 text-sm leading-relaxed text-zinc-600'>{item.description}</p>
							</li>
						))}
					</ol>
				</div>
			</section>

			<section
				id='system-requirements'
				aria-labelledby='system-requirements-heading'
				className='border-t border-zinc-200/70 bg-[#fafafa] py-16 lg:py-20'
			>
				<div className='mx-auto max-w-[1060px] px-6'>
					<div className='grid grid-cols-1 gap-6 lg:grid-cols-2'>
						<div className='rounded-2xl border border-zinc-200/85 bg-white p-6 sm:p-7'>
							<h2
								id='system-requirements-heading'
								className='text-foreground text-xl font-semibold tracking-tight'
							>
								系统要求
							</h2>
							<dl className='mt-5 divide-y divide-zinc-200/70'>
								{SYSTEM_REQUIREMENTS.map((req) => (
									<div
										key={req.label}
										className='py-3.5 first:pt-0 last:pb-0'
									>
										<dt className='text-foreground text-sm font-medium'>{req.label}</dt>
										<dd className='mt-1 text-sm leading-relaxed text-zinc-600'>{req.detail}</dd>
									</div>
								))}
							</dl>
						</div>

						<div className='flex flex-col justify-between rounded-2xl border border-zinc-200/85 bg-white p-6 sm:p-7'>
							<div>
								<h2 className='text-foreground text-xl font-semibold tracking-tight'>
									桌面端与网页端怎么选
								</h2>
								<p className='mt-2.5 text-sm leading-relaxed text-zinc-600'>
									桌面端与网页端共用同一账号、余额与工作空间，你可以按使用场景随时切换：
								</p>
								<ul className='mt-5 space-y-3.5 text-sm leading-relaxed text-zinc-600'>
									<li className='rounded-xl border border-zinc-200/70 bg-[#fafafa] p-4'>
										<strong className='text-foreground block font-medium'>
											Sealos Desktop 桌面端
										</strong>
										<span className='mt-1 block'>
											适合直接读取本地代码仓库、用自然语言让内置 Agent
											完成镜像构建、依赖配置、排障与日常部署。
										</span>
									</li>
									<li className='rounded-xl border border-zinc-200/70 bg-[#fafafa] p-4'>
										<strong className='text-foreground block font-medium'>
											Sealos 网页端控制台
										</strong>
										<span className='mt-1 block'>
											免安装，打开浏览器即可从 300+ 开源应用模板一键部署，或在 Linux
											等设备上管理云端容器、数据库与对象存储。
										</span>
									</li>
								</ul>
							</div>

							<div className='mt-6 flex flex-wrap items-center gap-2.5 border-t border-zinc-200/75 pt-5 text-xs font-medium'>
								<a
									href='https://cloud.sealos.run/'
									target='_blank'
									rel='noopener noreferrer'
									data-track='console_click'
									data-track-label='downloads_compare_web_console'
									className='inline-flex h-9 items-center rounded-full bg-[#171717] px-4 text-white transition-colors hover:bg-zinc-800'
								>
									进入网页端控制台 ↗
								</a>
								<Link
									href='/products/app-store'
									className='inline-flex h-9 items-center rounded-full border border-zinc-200 bg-white px-4 text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-950'
								>
									浏览应用商店
								</Link>
								<Link
									href='/pricing/payg'
									className='inline-flex h-9 items-center rounded-full border border-zinc-200 bg-white px-4 text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-950'
								>
									查看按量计费
								</Link>
								<Link
									href='/docs'
									className='inline-flex h-9 items-center rounded-full border border-zinc-200 bg-white px-4 text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-950'
								>
									阅读使用文档
								</Link>
							</div>
						</div>
					</div>
				</div>
			</section>

			<section
				id='faq'
				aria-labelledby='downloads-faq-heading'
				className='scroll-mt-20 border-t border-zinc-200/70 bg-white py-16 lg:py-20'
			>
				<div className='mx-auto max-w-[880px] px-6'>
					<div className='mx-auto max-w-xl text-center'>
						<h2
							id='downloads-faq-heading'
							className='text-foreground text-2xl leading-tight font-semibold tracking-tight sm:text-[32px]'
						>
							安装与下载常见问题
						</h2>
						<p className='mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base'>
							关于芯片版本选择、校验核对、安全提醒与首登体验金的解答。
						</p>
					</div>

					<div className='mt-10 w-full overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]'>
						{DOWNLOADS_FAQS.map((faq, index) => (
							<details
								key={faq.question}
								open={index === 0}
								className={cn(faqStyles['item'], 'group border-b border-zinc-200/75 last:border-b-0')}
							>
								<summary className='focus-visible:outline-brand text-foreground flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-4.5 text-[15.5px] leading-snug font-medium transition-colors hover:bg-[#fafafa] focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-7 [&::-webkit-details-marker]:hidden'>
									<span className='flex min-w-0 items-baseline gap-3.5 text-pretty'>
										<span className='shrink-0 font-mono text-xs font-medium text-zinc-400 tabular-nums transition-colors group-open:text-[#005bff]'>
											{String(index + 1).padStart(2, '0')}
										</span>
										<span>{faq.question}</span>
									</span>
									<span className='inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-zinc-100/80 text-zinc-500 transition-all duration-200 group-open:rotate-180 group-open:bg-[#005bff]/10 group-open:text-[#005bff]'>
										<Icon
											src={ChevronDownIcon}
											className='size-3.5'
											aria-hidden
										/>
									</span>
								</summary>
								<p className='m-0 pr-8 pb-5 pl-[52px] text-sm leading-[1.75] text-zinc-600 sm:pl-[56px]'>
									{faq.answer}
								</p>
							</details>
						))}
					</div>
				</div>
			</section>

			<section className='border-t border-zinc-200/70 bg-[#fafafa] py-14 lg:py-16'>
				<div className='mx-auto max-w-[1060px] px-6'>
					<div className='rounded-3xl border border-zinc-200/85 bg-white px-7 py-9 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:px-10'>
						<div className='flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center'>
							<div>
								<h2 className='text-foreground text-xl font-semibold tracking-tight sm:text-2xl'>
									立即下载 Sealos Desktop，首次登录实名领{' '}
									<span className='text-[#005bff]'>¥10 体验金</span>
								</h2>
								<p className='mt-2 text-sm text-zinc-500'>
									按量计费无月租，下载安装后几分钟即可完成首个项目上线。
								</p>
							</div>
							<a
								href='https://cloud.sealos.run/'
								target='_blank'
								rel='noopener noreferrer'
								data-track='console_click'
								data-track-label='downloads_bottom_web_console'
								className='inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-zinc-300 bg-white px-5 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-400 hover:text-zinc-950'
							>
								直接进入网页端 ↗
							</a>
						</div>

						{directDownloads.length > 0 && (
							<div className='mt-6 flex flex-wrap items-center gap-2.5 border-t border-zinc-200/80 pt-5'>
								<span className='text-xs font-medium text-zinc-500 sm:text-sm'>官方安装包直链：</span>
								{directDownloads.map((item) => (
									<a
										key={item.key}
										href={item.href}
										download
										data-desktop-download=''
										data-track-label={`downloads_bottom_${item.key === 'macArm64' ? 'mac_arm64' : item.key === 'macX64' ? 'mac_x64' : 'windows'}`}
										className='inline-flex items-center rounded-full bg-[#171717] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-800 sm:text-sm'
									>
										{item.label}
									</a>
								))}
							</div>
						)}
					</div>
				</div>
			</section>
		</div>
	);
}
