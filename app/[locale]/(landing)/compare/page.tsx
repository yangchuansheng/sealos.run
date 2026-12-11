import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import { ChevronRightIcon } from '@/assets/icons';
import { COMPARE_DOWNLOAD_HREF, COMPARE_HUB_META, COMPARE_WELCOME_CREDIT_CNY } from '@/libs/compare/constants';
import { COMPARE_PAGES, getComparePagesByGroup } from '@/libs/compare/registry';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { getPrimaryLocale, isRoutingLocale } from '@/libs/i18n/routing';
import { buildCompareHubJsonLd, buildCompareHubMetadata } from '@/libs/seo/compare';
import { serializeJsonLd } from '@/libs/seo/site';
import { cn } from '@/libs/utils/styling';
import { CompareBottomCta } from './components/CompareBottomCta';
import { CompareCard } from './components/CompareCard';

const geist = Geist({ subsets: ['latin'], display: 'swap' });

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	const isIndexableLocale = isRoutingLocale(locale) && getPrimaryLocale(locale) === 'zh';
	return buildCompareHubMetadata(isIndexableLocale);
}

export default async function CompareHubPage({ params }: { params: Promise<{ locale: string }> }) {
	const { locale } = await params;
	const isZh = isRoutingLocale(locale) && getPrimaryLocale(locale) === 'zh';
	const jsonLd = buildCompareHubJsonLd(COMPARE_PAGES);
	const sealosVsPages = getComparePagesByGroup('sealos-vs');
	const roundupAndVersusPages = getComparePagesByGroup('roundup-and-versus');

	return (
		<div className={cn(geist.className, 'flex w-full flex-col overflow-x-clip bg-[#fafafa]')}>
			{isZh && (
				<script
					type='application/ld+json'
					// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data serialized with serializeJsonLd
					dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
				/>
			)}

			<section
				aria-labelledby='compare-hub-heading'
				className='mx-auto w-full max-w-[1060px] px-5 pt-9 pb-10 sm:px-6 sm:pt-12 sm:pb-12'
			>
				<nav
					aria-label='面包屑导航'
					className='flex items-center gap-1.5 text-xs text-zinc-500'
				>
					<Link
						href='/'
						className='transition-colors hover:text-[#171717]'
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
						className='font-medium text-zinc-700'
					>
						平台对比
					</span>
				</nav>

				<h1
					id='compare-hub-heading'
					className='mt-5 max-w-3xl text-[30px] leading-[1.18] font-semibold tracking-tight text-[#171717] sm:text-[42px]'
				>
					{COMPARE_HUB_META.h1}
				</h1>

				<p className='mt-3.5 max-w-[680px] text-[15.5px] leading-[1.68] text-zinc-600 sm:text-[17px]'>
					{COMPARE_HUB_META.subtitle}
				</p>

				<p className='mt-5 flex items-start gap-2 text-xs leading-relaxed text-zinc-500 sm:items-center sm:text-[13px]'>
					<span
						aria-hidden='true'
						className='mt-1.5 size-1.5 shrink-0 rounded-full bg-emerald-500 sm:mt-0'
					/>
					<span>{COMPARE_HUB_META.sourceBar}</span>
				</p>

				<div className='mt-6 flex flex-wrap items-center gap-3'>
					<Link
						href={COMPARE_DOWNLOAD_HREF}
						data-track='cta_click'
						data-track-label='compare_hub_hero_download'
						className='inline-flex h-10 items-center justify-center rounded-full bg-[#171717] px-5 text-sm font-medium whitespace-nowrap text-white transition-colors hover:bg-black active:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
					>
						下载 Sealos
					</Link>
					<span className='inline-flex items-center rounded-full border border-[#005bff]/18 bg-white px-3.5 py-1.5 text-xs font-medium text-[#404040]'>
						首次下载登录并完成实名，赠 ¥{COMPARE_WELCOME_CREDIT_CNY} 余额
					</span>
				</div>
			</section>

			<section
				aria-labelledby='compare-sealos-vs-heading'
				className='mx-auto w-full max-w-[1060px] px-5 pb-14 sm:px-6'
			>
				<div className='mb-5 flex flex-wrap items-baseline justify-between gap-2'>
					<h2
						id='compare-sealos-vs-heading'
						className='text-lg font-semibold tracking-tight text-[#171717] sm:text-xl'
					>
						Sealos vs 主流平台
					</h2>
					<span className='text-xs text-zinc-500 sm:text-sm'>
						按架构定位、国内访问、托管数据库与真实月账单逐项对照
					</span>
				</div>

				<div
					className={cn(
						'grid grid-cols-1 gap-5 sm:grid-cols-2',
						sealosVsPages.length >= 3 && 'lg:grid-cols-3',
					)}
				>
					{sealosVsPages.map((entry) => (
						<CompareCard
							key={entry.slug}
							entry={entry}
						/>
					))}
				</div>
			</section>

			{roundupAndVersusPages.length > 0 && (
				<section
					aria-labelledby='compare-versus-heading'
					className='mx-auto w-full max-w-[1060px] px-5 pb-14 sm:px-6'
				>
					<div className='mb-5 flex flex-wrap items-baseline justify-between gap-2'>
						<h2
							id='compare-versus-heading'
							className='text-lg font-semibold tracking-tight text-[#171717] sm:text-xl'
						>
							第三方热门平台对决
						</h2>
						<span className='text-xs text-zinc-500 sm:text-sm'>
							独立评测主流第三方云平台各自的边界与适用场景
						</span>
					</div>

					<div
						className={cn('grid grid-cols-1 gap-5', roundupAndVersusPages.length >= 2 && 'md:grid-cols-2')}
					>
						{roundupAndVersusPages.map((entry) => (
							<CompareCard
								key={entry.slug}
								entry={entry}
								variant={roundupAndVersusPages.length === 1 ? 'horizontal' : 'wide'}
							/>
						))}
					</div>
				</section>
			)}

			<section className='mx-auto w-full max-w-[1060px] px-5 pb-8 sm:px-6'>
				<CompareBottomCta trackSource='hub' />
			</section>
		</div>
	);
}
