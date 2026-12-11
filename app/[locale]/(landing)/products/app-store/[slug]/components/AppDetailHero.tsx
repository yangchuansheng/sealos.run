import { ArrowUpRightIcon, ChevronRightIcon, StarIcon } from '@/assets/icons';
import { APPSTORE_CATEGORY_LABELS } from '@/libs/appstore/constants';
import type { AppStoreTemplate } from '@/libs/appstore/types';
import { Badge } from '@/libs/components/ui/badge';
import { Button } from '@/libs/components/ui/button';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { buildDownloadsHrefForIntercept, buildSealosTemplateDeeplink } from '@/libs/utils/sealos-deeplink';
import { AppStoreIcon } from '../../components/AppStoreIcon';

function formatUpdatedDate(isoDate?: string): string | undefined {
	if (!isoDate) {
		return undefined;
	}
	const parsed = new Date(isoDate);
	if (Number.isNaN(parsed.getTime())) {
		return undefined;
	}
	return parsed.toISOString().slice(0, 10);
}

export function AppDetailHero({
	template,
	isCircuitBroken = false,
}: {
	template: AppStoreTemplate;
	isCircuitBroken?: boolean;
}) {
	const categoryLabel = APPSTORE_CATEGORY_LABELS[template.category];
	const updatedDate = formatUpdatedDate(template.updatedAt);
	const showWebsite = Boolean(template.website && template.website !== template.github);
	const templateDeeplink = isCircuitBroken ? null : buildSealosTemplateDeeplink(template.templateName);
	const downloadsHref = buildDownloadsHrefForIntercept(
		`/products/app-store/${template.slug}`,
		isCircuitBroken ? null : template.templateName,
	);

	return (
		<section className='border-border border-b-hairline bg-linear-to-b from-zinc-50 via-blue-50/40 to-white'>
			<div className='container mx-auto px-6 pt-28 pb-10 sm:pt-32 sm:pb-12'>
				<nav
					aria-label='面包屑'
					className='text-muted-foreground flex flex-wrap items-center gap-1.5 text-sm'
				>
					<Link
						href='/'
						className='hover:text-foreground transition-colors'
					>
						首页
					</Link>
					<Icon
						src={ChevronRightIcon}
						className='size-4 shrink-0'
						aria-hidden
					/>
					<Link
						href='/products/app-store'
						className='hover:text-foreground transition-colors'
					>
						应用商店
					</Link>
					<Icon
						src={ChevronRightIcon}
						className='size-4 shrink-0'
						aria-hidden
					/>
					<span>{categoryLabel}</span>
					<Icon
						src={ChevronRightIcon}
						className='size-4 shrink-0'
						aria-hidden
					/>
					<span
						className='text-foreground truncate font-medium'
						aria-current='page'
					>
						{template.title}
					</span>
				</nav>

				<div className='mt-8 flex flex-col gap-6'>
					<div className='flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5'>
						<div className='border-border border-hairline flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-white p-2.5 shadow-xs'>
							<AppStoreIcon
								alt={template.title}
								src={template.thumbnail}
								className='size-full'
								imageClassName='object-contain'
								fallbackClassName='size-10'
							/>
						</div>

						<div className='min-w-0 flex-1'>
							<div className='flex flex-wrap items-center gap-3'>
								<h1 className='text-foreground text-3xl font-semibold tracking-tight break-words sm:text-4xl'>
									{isCircuitBroken
										? `${template.title} 使用指南与维护说明`
										: `${template.title} 一键云端部署`}
								</h1>
								<Badge
									className='bg-accent text-muted-foreground rounded-sm border-none'
									size='sm'
								>
									<span className='bg-brand mr-1.5 inline-block size-1.5 rounded-full' />
									{categoryLabel}
								</Badge>
								{isCircuitBroken && (
									<Badge
										className='rounded-sm border border-amber-200 bg-amber-50 text-amber-800'
										size='sm'
									>
										维护中
									</Badge>
								)}
							</div>
							<p className='text-muted-foreground mt-3 max-w-3xl text-base leading-relaxed sm:text-lg'>
								{template.description}
							</p>
						</div>
					</div>

					<div className='text-muted-foreground flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm'>
						{template.starsText && (
							<span className='inline-flex items-center gap-1.5 font-medium text-zinc-700'>
								<Icon
									src={StarIcon}
									className='text-brand size-4'
									aria-hidden
								/>
								{template.starsText}
							</span>
						)}
						{template.forksText && template.forksText !== '-' && <span>Fork {template.forksText}</span>}
						{template.licenseText && <span>{template.licenseText} 协议</span>}
						{updatedDate && <span>最近更新：{updatedDate}</span>}
						<span className='font-mono text-xs text-zinc-500'>模板：{template.templateName}</span>
					</div>

					{isCircuitBroken && (
						<output className='block max-w-3xl rounded-xl border border-amber-200/90 bg-amber-50/80 px-4 py-3 text-sm leading-relaxed text-amber-900'>
							当前模板维护中，暂不支持一键部署。您仍可下载 Sealos
							部署其他开源应用，或前往应用商店按需浏览。
						</output>
					)}

					<div className='flex flex-col items-start gap-2.5'>
						<div className='flex flex-wrap items-center gap-3'>
							<Link
								href={downloadsHref}
								data-track='cta_click'
								data-track-label='appstore_hero_download'
								className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
							>
								下载 Sealos
							</Link>

							{!isCircuitBroken && templateDeeplink && (
								<a
									href={templateDeeplink}
									data-track='template_click'
									data-template-slug={template.templateName}
									data-track-label='appstore_hero_deeplink'
									className='desktop-deeplink border-brand/40 text-brand hover:bg-blue-50/70 hidden h-11 items-center gap-1.5 rounded-full border bg-white px-5 text-sm font-medium transition-colors lg:inline-flex'
								>
									<span>已安装？直接打开 Sealos</span>
									<Icon
										src={ArrowUpRightIcon}
										className='size-4'
										aria-hidden
									/>
								</a>
							)}

							{isCircuitBroken && (
								<Button
									asChild
									variant='outline'
									size='lg'
									className='rounded-full px-5'
								>
									<Link
										href='/products/app-store'
										data-track='cta_click'
										data-track-label='appstore_hero_browse_alternatives'
									>
										<span>返回应用商店</span>
									</Link>
								</Button>
							)}

							<Button
								asChild
								variant='outline'
								size='lg'
								className='rounded-full px-5'
							>
								<a href='#guide'>{isCircuitBroken ? '使用说明' : '部署指南'}</a>
							</Button>

							{template.github && (
								<Button
									asChild
									variant='outline'
									size='lg'
									className='rounded-full px-5'
								>
									<a
										href={template.github}
										target='_blank'
										rel='noopener noreferrer'
									>
										<span>GitHub</span>
										<Icon
											src={ArrowUpRightIcon}
											className='size-4'
											aria-hidden
										/>
									</a>
								</Button>
							)}

							{showWebsite && (
								<Button
									asChild
									variant='outline'
									size='lg'
									className='rounded-full px-5'
								>
									<a
										href={template.website}
										target='_blank'
										rel='noopener noreferrer'
									>
										<span>官网</span>
										<Icon
											src={ArrowUpRightIcon}
											className='size-4'
											aria-hidden
										/>
									</a>
								</Button>
							)}

							{template.youtube && (
								<Button
									asChild
									variant='outline'
									size='lg'
									className='rounded-full px-5'
								>
									<a
										href={template.youtube}
										target='_blank'
										rel='noopener noreferrer'
									>
										<span>演示视频</span>
										<Icon
											src={ArrowUpRightIcon}
											className='size-4'
											aria-hidden
										/>
									</a>
								</Button>
							)}
						</div>

						<p className='text-muted-foreground text-xs'>
							首次下载登录并完成实名，赠 ¥10 余额
							{!isCircuitBroken && templateDeeplink && (
								<span className='hidden lg:inline'> · 已安装可直接打开部署计划页（不自动扣费）</span>
							)}
						</p>
					</div>
				</div>
			</div>
		</section>
	);
}
