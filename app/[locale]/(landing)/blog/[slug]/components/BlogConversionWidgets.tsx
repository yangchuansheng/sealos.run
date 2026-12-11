import { ArrowUpRightIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import type { BlogConversionTarget } from '@/libs/utils/console-links';
import { buildDownloadsHrefForIntercept, buildSealosTemplateDeeplink } from '@/libs/utils/sealos-deeplink';

export { BlogMobileStickyBar } from './BlogMobileStickyBar';

const EXACT_REWARD_COPY = '首次下载登录并完成实名，赠 ¥10 余额';

export function formatBlogConversionCopy(target: BlogConversionTarget): { headline: string; summary: string } {
	if (!target.templateName) {
		return {
			headline: '一键部署热门开源应用模板',
			summary: `${EXACT_REWARD_COPY}，按量计费、暂停不计费。`,
		};
	}

	const normalizedSummary = target.summary
		.replace(/首次下载登录\s*Sealos\s*并完成实名，赠\s*¥10\s*余额/g, EXACT_REWARD_COPY)
		.replace(/一键拉起/g, '一键部署');

	return {
		headline: target.headline,
		summary: normalizedSummary,
	};
}

function resolveBlogConversionLinks(target: BlogConversionTarget, sourcePath?: string) {
	const templateDeeplink = target.templateName ? buildSealosTemplateDeeplink(target.templateName) : null;
	const downloadsHref = buildDownloadsHrefForIntercept(sourcePath, target.templateName ?? null);
	const deeplinkLabel = target.templateLabel
		? `已安装？直接打开 ${target.templateLabel} 部署页`
		: '已安装？直接打开 Sealos';
	return { templateDeeplink, downloadsHref, deeplinkLabel };
}

export function BlogTopActionBar({ target, sourcePath }: { target: BlogConversionTarget; sourcePath?: string }) {
	const { downloadsHref } = resolveBlogConversionLinks(target, sourcePath);
	const { headline, summary } = formatBlogConversionCopy(target);

	return (
		<aside
			aria-label='快速体验 Sealos'
			data-blog-top-cta=''
			className='border-border mb-8 rounded-xl border bg-zinc-50/90 p-4 sm:p-5 lg:hidden'
		>
			<div className='flex flex-col gap-3'>
				<div className='flex flex-col gap-1'>
					<p className='text-foreground text-sm font-semibold sm:text-base'>{headline}</p>
					<p className='text-muted-foreground text-xs leading-relaxed sm:text-sm'>{summary}</p>
				</div>

				<div className='flex flex-wrap items-center gap-2.5'>
					<Link
						href={downloadsHref}
						data-track='cta_click'
						data-track-label='blog_top_download'
						className='bg-[#171717] hover:bg-black active:bg-black inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-white transition-colors sm:text-sm'
					>
						<span>下载 Sealos</span>
					</Link>
				</div>
			</div>
		</aside>
	);
}

export function BlogSidebarConversionCard({
	target,
	sourcePath,
}: {
	target: BlogConversionTarget;
	sourcePath?: string;
}) {
	const { templateDeeplink, downloadsHref, deeplinkLabel } = resolveBlogConversionLinks(target, sourcePath);
	const { headline, summary } = formatBlogConversionCopy(target);

	return (
		<section
			aria-label='立即在 Sealos 部署'
			className='border-border rounded-xl border bg-zinc-50/90 p-4'
		>
			<p className='text-brand text-xs font-medium'>{EXACT_REWARD_COPY}</p>
			<p className='text-foreground mt-1 text-base leading-snug font-semibold'>{headline}</p>
			<p className='text-muted-foreground mt-1.5 text-xs leading-relaxed'>{summary}</p>

			<div className='mt-3.5 flex flex-col gap-2'>
				<Link
					href={downloadsHref}
					data-track='cta_click'
					data-track-label='blog_sidebar_download'
					className='bg-[#171717] hover:bg-black active:bg-black inline-flex w-full items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
				>
					<span>下载 Sealos</span>
				</Link>
				{templateDeeplink && (
					<a
						href={templateDeeplink}
						data-track='template_click'
						data-template-slug={target.trackTemplateSlug}
						data-track-label='blog_sidebar_deeplink'
						className='desktop-deeplink border-brand/40 text-brand hover:bg-blue-50/70 hidden w-full items-center justify-center gap-1.5 rounded-full border bg-white px-3.5 py-1.5 text-xs font-medium transition-colors lg:inline-flex'
					>
						<span>{deeplinkLabel}</span>
						<Icon
							src={ArrowUpRightIcon}
							className='size-3.5 shrink-0'
							aria-hidden
						/>
					</a>
				)}
			</div>

			<div className='border-border mt-3 border-t pt-2.5'>
				<Link
					href='/products/app-store'
					data-track='cta_click'
					data-track-label='blog_sidebar_appstore'
					className='text-muted-foreground hover:text-foreground block text-xs transition-colors'
				>
					浏览应用商店模板 →
				</Link>
			</div>
		</section>
	);
}
