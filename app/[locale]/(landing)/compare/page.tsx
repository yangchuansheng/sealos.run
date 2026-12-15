import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import { ChevronRightIcon } from '@/assets/icons';
import { COMPARE_DOWNLOAD_HREF, COMPARE_HUB_META, COMPARE_WELCOME_CREDIT_CNY } from '@/libs/compare/constants';
import {
	COMPARE_HUB_GROUPS,
	COMPARE_HUB_OVERVIEW,
	COMPARE_HUB_SCENARIOS,
	COMPARE_HUB_SOURCE_BAR,
	getCompareHubOverviewColumns,
} from '@/libs/compare/hub';
import { COMPARE_PAGES, getComparePagePath, getComparePagesByGroup } from '@/libs/compare/registry';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { getPrimaryLocale, isRoutingLocale } from '@/libs/i18n/routing';
import { buildCompareHubJsonLd, buildCompareHubMetadata } from '@/libs/seo/compare';
import { serializeJsonLd } from '@/libs/seo/site';
import { cn } from '@/libs/utils/styling';
import { CompareBottomCta } from './components/CompareBottomCta';
import { CompareCard } from './components/CompareCard';

const geist = Geist({ subsets: ['latin'], display: 'swap' });

interface CompareHubGroupConfig {
	id: string;
	heading: string;
	subtitle: string;
	pages: readonly (typeof COMPARE_PAGES)[number][];
}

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
	const overviewColumns = getCompareHubOverviewColumns(COMPARE_PAGES);
	const groups: CompareHubGroupConfig[] = COMPARE_HUB_GROUPS.map((group) => ({
		...group,
		pages: getComparePagesByGroup(group.id),
	}));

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
					<span>{COMPARE_HUB_SOURCE_BAR}</span>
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
				aria-labelledby='compare-overview-heading'
				className='mx-auto w-full max-w-[1060px] px-5 pb-14 sm:px-6'
			>
				<h2
					id='compare-overview-heading'
					className='text-xl font-semibold tracking-tight text-[#171717] sm:text-2xl'
				>
					四类方案总对照
				</h2>
				<p className='mt-2 max-w-3xl text-sm leading-relaxed text-zinc-600'>
					先按产品类型排除不适用项，再进入对应详情页比较规格、账单与迁移路径。轻量服务器与自建面板不是 Sealos
					的等价替代品。
				</p>
				<div className='mt-5 space-y-3 md:hidden'>
					{COMPARE_HUB_OVERVIEW.map((row) => (
						<article
							key={row.dimension}
							className='rounded-2xl border border-zinc-200/85 bg-white p-4'
						>
							<h3 className='text-sm font-semibold text-[#171717]'>{row.dimension}</h3>
							<dl className='mt-3 space-y-3'>
								{overviewColumns.map((column, index) => (
									<div key={column.slug}>
										<dt className='text-xs font-medium text-[#005bff]'>
											<Link href={column.href}>{column.label}</Link>
										</dt>
										<dd className='mt-1 text-[13px] leading-relaxed text-zinc-600'>
											{row.cells[index]}
										</dd>
									</div>
								))}
							</dl>
						</article>
					))}
				</div>
				<div className='mt-5 hidden overflow-x-auto rounded-2xl border border-zinc-200/85 bg-white md:block'>
					<table className='w-full min-w-[860px] border-collapse text-left text-sm'>
						<thead>
							<tr className='border-b border-zinc-200/80 bg-[#fafafa] text-xs text-zinc-500'>
								<th
									scope='col'
									className='w-[18%] px-4 py-3.5 font-medium'
								>
									对比维度
								</th>
								{overviewColumns.map((column) => (
									<th
										key={column.slug}
										scope='col'
										className='w-[20.5%] px-4 py-3.5 font-medium text-[#005bff]'
									>
										<Link
											href={column.href}
											className='hover:underline'
										>
											{column.label}
										</Link>
									</th>
								))}
							</tr>
						</thead>
						<tbody className='divide-y divide-zinc-200/75'>
							{COMPARE_HUB_OVERVIEW.map((row) => (
								<tr key={row.dimension}>
									<th
										scope='row'
										className='px-4 py-4 align-top font-medium text-[#171717]'
									>
										{row.dimension}
									</th>
									{overviewColumns.map((column, index) => (
										<td
											key={column.slug}
											className='px-4 py-4 align-top text-[13px] leading-relaxed text-zinc-600'
										>
											{row.cells[index]}
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</section>

			<section
				aria-labelledby='compare-scenarios-heading'
				className='mx-auto w-full max-w-[1060px] px-5 pb-14 sm:px-6'
			>
				<h2
					id='compare-scenarios-heading'
					className='text-xl font-semibold tracking-tight text-[#171717] sm:text-2xl'
				>
					你的处境 → 该看哪页
				</h2>
				<p className='mt-2 text-sm leading-relaxed text-zinc-600'>
					不确定选哪个平台时，从当前业务形态和最先要解决的问题进入。
				</p>
				<div className='mt-5 space-y-3 md:hidden'>
					{COMPARE_HUB_SCENARIOS.map((scenario) => (
						<Link
							key={scenario.slug}
							href={getComparePagePath(scenario.slug)}
							className='block rounded-2xl border border-zinc-200/85 bg-white p-4 transition-colors hover:border-[#005bff]/40'
						>
							<span className='block text-sm font-semibold text-[#171717]'>{scenario.situation}</span>
							<span className='mt-1.5 block text-xs leading-relaxed text-zinc-500'>
								先看：{scenario.priority}
							</span>
							<span className='mt-2 inline-block text-xs font-medium text-[#005bff]'>
								{scenario.label} →
							</span>
						</Link>
					))}
				</div>
				<div className='mt-5 hidden overflow-x-auto rounded-2xl border border-zinc-200/85 bg-white md:block'>
					<table className='w-full min-w-[720px] border-collapse text-left text-sm'>
						<thead>
							<tr className='border-b border-zinc-200/80 bg-[#fafafa] text-xs text-zinc-500'>
								<th
									scope='col'
									className='w-[38%] px-5 py-3.5 font-medium'
								>
									你的处境
								</th>
								<th
									scope='col'
									className='w-[27%] px-5 py-3.5 font-medium'
								>
									优先比较
								</th>
								<th
									scope='col'
									className='px-5 py-3.5 font-medium'
								>
									推荐入口
								</th>
							</tr>
						</thead>
						<tbody className='divide-y divide-zinc-200/75'>
							{COMPARE_HUB_SCENARIOS.map((scenario) => (
								<tr key={scenario.slug}>
									<th
										scope='row'
										className='px-5 py-4 align-top font-medium text-[#171717]'
									>
										{scenario.situation}
									</th>
									<td className='px-5 py-4 align-top text-zinc-600'>{scenario.priority}</td>
									<td className='px-5 py-4 align-top'>
										<Link
											href={getComparePagePath(scenario.slug)}
											className='font-medium text-[#005bff] underline-offset-4 hover:underline'
										>
											{scenario.label} →
										</Link>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</section>

			{groups.map((group, index) => (
				<section
					key={group.id}
					aria-labelledby={`compare-group-${group.id}-heading`}
					className='mx-auto w-full max-w-[1060px] px-5 pb-14 sm:px-6'
				>
					<div className='mb-5 flex flex-wrap items-baseline justify-between gap-2'>
						<h2
							id={`compare-group-${group.id}-heading`}
							className='text-lg font-semibold tracking-tight text-[#171717] sm:text-xl'
						>
							{group.heading}
						</h2>
						<span className='text-xs text-zinc-500 sm:text-sm'>{group.subtitle}</span>
					</div>
					<div
						className={cn(
							'grid grid-cols-1 gap-5',
							group.pages.length >= 2 && 'md:grid-cols-2',
							group.pages.length >= 3 && 'lg:grid-cols-3',
						)}
					>
						{group.pages.map((entry) => (
							<CompareCard
								key={entry.slug}
								entry={entry}
							/>
						))}
					</div>
					{index === 0 && (
						<p className='mt-4 text-xs text-zinc-500'>
							各页均附官方来源、核查日期、迁移清单与真实账单边界；竞品优势不会被隐藏。
						</p>
					)}
				</section>
			))}

			<section className='mx-auto w-full max-w-[1060px] px-5 pb-8 sm:px-6'>
				<CompareBottomCta trackSource='hub' />
			</section>
		</div>
	);
}
