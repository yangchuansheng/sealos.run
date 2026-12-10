import { DownloadButtons } from '@/app/[locale]/(landing)/downloads/components/DownloadButtons';
import { ArrowUpRightIcon, FlatArrowRightIcon } from '@/assets/icons';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { SealosTemplateDeeplinkAnchor } from '@/libs/components/SealosTemplateDeeplinkAnchor';
import { Badge } from '@/libs/components/ui/badge';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { HUB_PATH, SPOKE_ARTICLES } from '@/libs/seo/deepseek-harness';
import { buildConsoleTemplateDeployUrl } from '@/libs/utils/console-links';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';
import { buildDownloadsHrefForIntercept, buildSealosTemplateDeeplink } from '@/libs/utils/sealos-deeplink';
import { getDirectDesktopDownloadItems } from './BlogConversionWidgets';

export interface DafeiyuClusterBannerProps {
	variant: 'top' | 'bottom';
	currentSlug: string;
	downloads: DesktopDownloads;
	enabled: boolean;
}

export function DafeiyuClusterBanner({ variant, currentSlug, downloads, enabled }: DafeiyuClusterBannerProps) {
	const currentArticle = SPOKE_ARTICLES.find((item) => item.slug === currentSlug);
	const siblingArticles = SPOKE_ARTICLES.filter((item) => item.slug !== currentSlug);
	const astrbotDeployUrl = buildConsoleTemplateDeployUrl({
		templateName: 'astrbot',
		utmContent: currentSlug,
	});
	const dshDeployUrl = buildConsoleTemplateDeployUrl({
		templateName: 'deepseek-harness',
		utmContent: currentSlug,
	});
	const astrbotDeeplink = buildSealosTemplateDeeplink('astrbot');
	const dshDeeplink = buildSealosTemplateDeeplink('deepseek-harness');
	const downloadsHref = buildDownloadsHrefForIntercept(`/blog/${currentSlug}`, 'astrbot');
	const directLinks = getDirectDesktopDownloadItems(downloads, enabled);

	if (variant === 'top') {
		return (
			<aside
				aria-label='DeepSeek 大肥鱼云端部署快速入口'
				className='border-brand mb-10 rounded-xl border border-dashed bg-zinc-50 p-5'
			>
				<div className='flex flex-col gap-4'>
					<div className='flex flex-col justify-between gap-3 sm:flex-row sm:items-center'>
						<div className='flex flex-col gap-1.5'>
							<div className='flex flex-wrap items-center gap-2'>
								<Badge
									variant='outline'
									size='sm'
								>
									<span className='bg-brand size-1.5 shrink-0 rounded-full' />
									<span>DeepSeek 大肥鱼云端部署专题</span>
								</Badge>
								{currentArticle && (
									<span className='text-muted-foreground text-xs'>{currentArticle.stage}</span>
								)}
							</div>
							<p className='text-foreground text-sm leading-relaxed'>
								免挂本地电脑，5 分钟把大肥鱼托管到云端 24 小时在线，首次下载登录 Sealos 并完成实名，赠
								¥10 余额。
							</p>
						</div>

						<Link
							href={HUB_PATH}
							data-track='cta_click'
							data-track-label='dafeiyu_top_hub'
							className='border-border text-muted-foreground hover:border-brand hover:text-brand inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-white px-3.5 py-1.5 text-xs font-medium transition-colors'
						>
							<span>大肥鱼部署总览</span>
							<Icon
								src={FlatArrowRightIcon}
								className='size-3.5'
								aria-hidden
							/>
						</Link>
					</div>

					<div className='flex flex-wrap items-center gap-2.5'>
						{astrbotDeeplink ? (
							<SealosTemplateDeeplinkAnchor
								deeplinkHref={astrbotDeeplink}
								mobileHref={astrbotDeployUrl}
								data-track='template_click'
								data-template-slug='astrbot'
								data-track-label='dafeiyu_top_astrbot_deeplink'
								className='bg-brand hover:bg-brand/90 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-white transition-colors sm:text-sm'
							>
								<span>在 Sealos 中一键部署 AstrBot</span>
								<Icon
									src={ArrowUpRightIcon}
									className='size-3.5 shrink-0'
									aria-hidden
								/>
							</SealosTemplateDeeplinkAnchor>
						) : (
							<a
								href={astrbotDeployUrl}
								target='_blank'
								rel='noopener noreferrer'
								data-track='template_click'
								data-template-slug='astrbot'
								className='bg-brand hover:bg-brand/90 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-white transition-colors sm:text-sm'
							>
								<span>在 Sealos 中一键部署 AstrBot</span>
								<Icon
									src={ArrowUpRightIcon}
									className='size-3.5 shrink-0'
									aria-hidden
								/>
							</a>
						)}

						<Link
							href={downloadsHref}
							data-track='cta_click'
							data-track-label='dafeiyu_top_download_guide'
							className='border-brand/40 text-brand hover:bg-blue-50/70 inline-flex items-center rounded-full border bg-white px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm'
						>
							还没安装？立即下载 Sealos
						</Link>

						{enabled && directLinks.length > 0 && (
							<div className='flex flex-wrap items-center gap-1.5'>
								<span className='text-muted-foreground text-xs'>直接下载：</span>
								{directLinks.map((item) => (
									<a
										key={item.label}
										href={item.href}
										download
										data-desktop-download=''
										className='border-border text-foreground hover:border-brand hover:text-brand inline-flex items-center rounded-full border bg-white px-3 py-1.5 text-xs font-medium transition-colors'
									>
										{item.shortLabel}
									</a>
								))}
							</div>
						)}
					</div>

					<p className='text-muted-foreground text-xs'>
						已安装 Sealos 可直接唤起部署计划页；也可{' '}
						<a
							href={astrbotDeployUrl}
							target='_blank'
							rel='noopener noreferrer'
							data-track='console_click'
							data-template-slug='astrbot'
							data-track-label='dafeiyu_top_web_deploy'
							data-web-intercept='bypass'
							className='hover:text-foreground underline underline-offset-4 transition-colors'
						>
							继续在网页控制台部署 AstrBot →
						</a>
					</p>
				</div>

				<div className='border-border mt-4 flex flex-wrap items-center gap-2 border-t pt-3.5 text-xs'>
					<span className='text-muted-foreground font-medium'>同专题导览：</span>
					{siblingArticles.map((article) => (
						<Link
							key={article.slug}
							href={article.url}
							data-track='cta_click'
							data-track-label={`dafeiyu_top_spoke_${article.slug}`}
							className='border-border text-foreground hover:border-brand hover:text-brand rounded-full border bg-white px-2.5 py-1 transition-colors'
						>
							{article.shortLabel}
						</Link>
					))}
				</div>
			</aside>
		);
	}

	return (
		<aside
			aria-label='专题下一步行动与延伸阅读'
			className='border-border mt-14 flex flex-col gap-6 rounded-xl border bg-zinc-50 p-6'
		>
			<div className='flex flex-col gap-5 border-b border-zinc-200 pb-6'>
				<div className='flex flex-col gap-1.5'>
					<p className='text-brand text-xs font-semibold'>下一步行动</p>
					<p className='text-foreground text-lg font-semibold sm:text-xl'>5 分钟云端部署 24 小时在线大肥鱼</p>
					<p className='text-muted-foreground text-sm leading-relaxed'>
						首次下载登录 Sealos 并完成实名，赠{' '}
						<strong className='text-foreground font-semibold'>¥10</strong>{' '}
						余额，按量付费、暂停不计费；已安装可直接一键唤起 AstrBot 或 DeepSeek Harness
						持久化模板，未安装可立即下载 Sealos。
					</p>
				</div>

				<div className='flex flex-col items-start gap-3'>
					<div className='flex flex-wrap items-center gap-2.5'>
						{astrbotDeeplink ? (
							<SealosTemplateDeeplinkAnchor
								deeplinkHref={astrbotDeeplink}
								mobileHref={astrbotDeployUrl}
								data-track='template_click'
								data-template-slug='astrbot'
								data-track-label='dafeiyu_bottom_astrbot_deeplink'
								className='bg-brand hover:bg-brand/90 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-medium text-white transition-colors'
							>
								<span>在 Sealos 中一键部署 AstrBot</span>
								<Icon
									src={ArrowUpRightIcon}
									className='size-4 shrink-0'
									aria-hidden
								/>
							</SealosTemplateDeeplinkAnchor>
						) : (
							<a
								href={astrbotDeployUrl}
								target='_blank'
								rel='noopener noreferrer'
								data-track='template_click'
								data-template-slug='astrbot'
								className='bg-brand hover:bg-brand/90 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-medium text-white transition-colors'
							>
								<span>在 Sealos 中一键部署 AstrBot</span>
								<Icon
									src={ArrowUpRightIcon}
									className='size-4 shrink-0'
									aria-hidden
								/>
							</a>
						)}
						{dshDeeplink ? (
							<SealosTemplateDeeplinkAnchor
								deeplinkHref={dshDeeplink}
								mobileHref={dshDeployUrl}
								data-track='template_click'
								data-template-slug='deepseek-harness'
								data-track-label='dafeiyu_bottom_dsh_deeplink'
								className='border-foreground text-foreground hover:border-brand hover:text-brand inline-flex h-11 items-center gap-1.5 rounded-full border bg-white px-4 text-sm font-medium transition-colors'
							>
								<span>在 Sealos 中部署 DeepSeek Harness</span>
								<Icon
									src={ArrowUpRightIcon}
									className='size-4 shrink-0'
									aria-hidden
								/>
							</SealosTemplateDeeplinkAnchor>
						) : (
							<a
								href={dshDeployUrl}
								target='_blank'
								rel='noopener noreferrer'
								data-track='template_click'
								data-template-slug='deepseek-harness'
								className='border-foreground text-foreground hover:border-brand hover:text-brand inline-flex h-11 items-center gap-1.5 rounded-full border bg-white px-4 text-sm font-medium transition-colors'
							>
								<span>在 Sealos 中部署 DeepSeek Harness</span>
								<Icon
									src={ArrowUpRightIcon}
									className='size-4 shrink-0'
									aria-hidden
								/>
							</a>
						)}
						<Link
							href={downloadsHref}
							data-track='cta_click'
							data-track-label='dafeiyu_bottom_download_guide'
							className='border-brand/40 text-brand hover:bg-blue-50/70 inline-flex h-11 items-center rounded-full border bg-white px-4 text-sm font-medium transition-colors'
						>
							还没安装？立即下载 Sealos
						</Link>
						<LandingOutlineButton
							href={HUB_PATH}
							size='md'
							borderStyle='dashed'
							showIcon={false}
							data-track='cta_click'
							data-track-label='dafeiyu_bottom_hub'
						>
							进入大肥鱼部署专题页
						</LandingOutlineButton>
					</div>

					<DownloadButtons
						downloads={downloads}
						enabled={enabled}
						align='start'
					/>

					<p className='text-muted-foreground text-xs'>
						也可在网页控制台直接部署：{' '}
						<a
							href={astrbotDeployUrl}
							target='_blank'
							rel='noopener noreferrer'
							data-track='console_click'
							data-template-slug='astrbot'
							data-track-label='dafeiyu_bottom_web_astrbot'
							data-web-intercept='bypass'
							className='hover:text-foreground underline underline-offset-4 transition-colors'
						>
							AstrBot
						</a>
						{' · '}
						<a
							href={dshDeployUrl}
							target='_blank'
							rel='noopener noreferrer'
							data-track='console_click'
							data-template-slug='deepseek-harness'
							data-track-label='dafeiyu_bottom_web_dsh'
							data-web-intercept='bypass'
							className='hover:text-foreground underline underline-offset-4 transition-colors'
						>
							DeepSeek Harness
						</a>
					</p>
				</div>
			</div>

			<div className='flex flex-col gap-3'>
				<p className='text-foreground text-sm font-semibold'>同专题其他深度指南</p>
				<div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
					{siblingArticles.map((article) => (
						<Link
							key={article.slug}
							href={article.url}
							data-track='cta_click'
							data-track-label={`dafeiyu_bottom_spoke_${article.slug}`}
							className='border-border hover:border-brand flex flex-col gap-1 rounded-lg border bg-white p-3.5 transition-colors'
						>
							<span className='text-brand text-xs font-medium'>{article.stage}</span>
							<span className='text-foreground text-sm leading-snug font-medium'>{article.title}</span>
						</Link>
					))}
				</div>
			</div>
		</aside>
	);
}
