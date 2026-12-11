import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import { notFound } from 'next/navigation';
import faqStyles from '@/app/[locale]/(landing)/use-cases/deepseek-harness/sections/FaqAccordion.module.css';
import { ChevronDownIcon } from '@/assets/icons';
import { buildCompareDownloadHref, COMPARE_HUB_PATH, COMPARE_WELCOME_CREDIT_CNY } from '@/libs/compare/constants';
import { COMPARE_PAGES, getComparePageBySlug, getRelatedComparePages } from '@/libs/compare/registry';
import type { CompareDecisionColumn, ComparePageEntry } from '@/libs/compare/types';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { getPrimaryLocale, isRoutingLocale } from '@/libs/i18n/routing';
import { buildCompareDetailJsonLd, buildCompareDetailMetadata } from '@/libs/seo/compare';
import { SITE_URL, serializeJsonLd } from '@/libs/seo/site';
import { cn } from '@/libs/utils/styling';
import { CompareBottomCta } from '../components/CompareBottomCta';
import { CompareBrandMark } from '../components/CompareBrandMark';
import { CompareCard } from '../components/CompareCard';

const geist = Geist({ subsets: ['latin'], display: 'swap' });

export const revalidate = 300;

export function generateStaticParams() {
	return COMPARE_PAGES.map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
	const { locale, slug } = await params;
	const entry = getComparePageBySlug(slug);
	if (!entry) {
		return {
			title: '对比页未找到 | Sealos',
			robots: { index: false, follow: false },
		};
	}
	const isIndexableLocale = isRoutingLocale(locale) && getPrimaryLocale(locale) === 'zh';
	return buildCompareDetailMetadata(entry, isIndexableLocale);
}

function DecisionCard({ column }: { column: CompareDecisionColumn }) {
	const isRecommended = Boolean(column.recommended);

	return (
		<article
			className={cn(
				'flex h-full flex-col rounded-2xl border p-6 sm:p-7',
				isRecommended
					? 'border-[#005bff]/30 bg-[#f5f8ff]/45 shadow-[0_1px_3px_rgba(0,91,255,0.05)]'
					: 'border-zinc-200/85 bg-white',
			)}
		>
			<div className='flex items-center justify-between gap-3'>
				<div className='flex min-w-0 items-center gap-3'>
					<span
						aria-hidden='true'
						className='inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
					>
						<CompareBrandMark
							brandId={column.brandId}
							size={16}
						/>
					</span>
					<h3 className='text-[17px] leading-snug font-semibold tracking-tight text-[#171717]'>
						{column.title}
					</h3>
				</div>

				{column.badge && (
					<span className='inline-flex shrink-0 items-center rounded-full bg-[#005bff]/10 px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-[#005bff]'>
						{column.badge}
					</span>
				)}
			</div>

			<p className='mt-3 text-sm leading-relaxed text-zinc-600'>{column.summary}</p>

			<ul className='mt-5 space-y-3 border-t border-zinc-200/70 pt-5'>
				{column.points.map((point) => (
					<li
						key={point}
						className='flex items-start gap-2.5 text-[14.5px] leading-[1.68] text-zinc-700'
					>
						<span
							aria-hidden='true'
							className={cn(
								'mt-2 size-1.5 shrink-0 rounded-full',
								isRecommended ? 'bg-[#005bff]' : 'bg-zinc-400',
							)}
						/>
						<span>{point}</span>
					</li>
				))}
			</ul>
		</article>
	);
}

function WinnerBadge({ label, tone, className }: { label: string; tone: 'brand' | 'neutral'; className?: string }) {
	return (
		<span
			className={cn(
				'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
				tone === 'brand'
					? 'bg-[#005bff]/10 text-[#005bff]'
					: 'bg-zinc-100 text-zinc-700 ring-1 ring-zinc-200/80 ring-inset',
				className,
			)}
		>
			{label}
		</span>
	);
}

function isInternalSiteUrl(url: string): boolean {
	return url.startsWith(SITE_URL);
}

function renderBillingSection(entry: ComparePageEntry) {
	const hasThirdColumn = Boolean(entry.columnLabels.third);
	const highlightLeft = entry.highlightColumn === 'left';

	return (
		<section
			id='billing'
			aria-labelledby='compare-billing-heading'
			className='scroll-mt-20 border-t border-zinc-200/75 bg-white py-12 sm:py-14'
		>
			<div className='mx-auto w-full max-w-[1000px] px-5 sm:px-6'>
				<div className='max-w-2xl'>
					<h2
						id='compare-billing-heading'
						className='text-2xl leading-tight font-semibold tracking-tight text-[#171717] sm:text-[28px]'
					>
						{entry.billing.heading}
					</h2>
					<p className='mt-2.5 text-sm leading-relaxed text-zinc-600 sm:text-[15px]'>
						{entry.billing.subtitle}
					</p>
				</div>

				<p className='mt-4 inline-flex items-start gap-2 rounded-xl border border-zinc-200/80 bg-[#fafafa] px-3.5 py-2.5 text-xs leading-relaxed text-zinc-600 sm:text-[13px]'>
					<span
						aria-hidden='true'
						className='mt-1.5 size-1.5 shrink-0 rounded-full bg-[#005bff]'
					/>
					<span>{entry.billing.regionNote}</span>
				</p>

				<div className='mt-5 space-y-4 md:hidden'>
					{entry.billing.rows.map((row) => (
						<article
							key={row.scenario}
							className='rounded-2xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)]'
						>
							<h3 className='text-[15px] leading-snug font-semibold text-[#171717]'>{row.scenario}</h3>
							<p className='mt-1 text-xs leading-relaxed text-zinc-500'>{row.spec}</p>

							<div className='mt-3.5 space-y-2.5'>
								<div
									className={cn(
										'rounded-xl border p-3.5',
										highlightLeft
											? 'border-[#005bff]/20 bg-[#f5f8ff]/55'
											: 'border-zinc-200/75 bg-[#fafafa]',
									)}
								>
									<div className='flex items-center justify-between gap-2'>
										<span
											className={cn(
												'text-xs font-semibold',
												highlightLeft ? 'text-[#005bff]' : 'text-zinc-600',
											)}
										>
											{entry.columnLabels.left}
										</span>
										{row.winner === 'left' && (
											<WinnerBadge
												label={row.winnerLabel ?? '更优'}
												tone={highlightLeft ? 'brand' : 'neutral'}
											/>
										)}
									</div>
									<div className='mt-1.5 text-[15px] font-semibold text-[#171717] tabular-nums'>
										{row.leftCost}
									</div>
									<p className='mt-1 text-xs leading-relaxed text-zinc-600'>{row.leftDetail}</p>
								</div>

								<div className='rounded-xl border border-zinc-200/75 bg-[#fafafa] p-3.5'>
									<div className='flex items-center justify-between gap-2'>
										<span className='text-xs font-semibold text-zinc-600'>
											{entry.columnLabels.right}
										</span>
										{row.winner === 'right' && (
											<WinnerBadge
												label={row.winnerLabel ?? '更优'}
												tone='neutral'
											/>
										)}
									</div>
									<div className='mt-1.5 text-[15px] font-semibold text-[#171717] tabular-nums'>
										{row.rightCost}
									</div>
									<p className='mt-1 text-xs leading-relaxed text-zinc-600'>{row.rightDetail}</p>
								</div>

								{hasThirdColumn && row.thirdCost && (
									<div className='rounded-xl border border-[#005bff]/20 bg-[#f5f8ff]/55 p-3.5'>
										<div className='flex items-center justify-between gap-2'>
											<span className='text-xs font-semibold text-[#005bff]'>
												{entry.columnLabels.third}
											</span>
											{row.winner === 'third' && (
												<WinnerBadge
													label={row.winnerLabel ?? '更优'}
													tone='brand'
												/>
											)}
										</div>
										<div className='mt-1.5 text-[15px] font-semibold text-[#171717] tabular-nums'>
											{row.thirdCost}
										</div>
										<p className='mt-1 text-xs leading-relaxed text-zinc-600'>{row.thirdDetail}</p>
									</div>
								)}
							</div>
						</article>
					))}
				</div>

				<div className='mt-5 hidden overflow-x-auto rounded-2xl border border-zinc-200/85 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] md:block'>
					<table
						className={cn(
							'w-full border-collapse text-left',
							hasThirdColumn ? 'min-w-[760px]' : 'min-w-[640px]',
						)}
					>
						<thead>
							<tr className='border-b border-zinc-200/80 bg-[#fafafa] text-xs font-medium tracking-wide text-zinc-500'>
								<th
									scope='col'
									className={cn('px-5 py-3.5', hasThirdColumn ? 'w-[25%]' : 'w-[30%]')}
								>
									典型场景与配置
								</th>
								<th
									scope='col'
									className={cn(
										'px-5 py-3.5',
										hasThirdColumn ? 'w-[25%]' : 'w-[35%]',
										highlightLeft && 'bg-[#f5f8ff]/80 text-[#005bff]',
									)}
								>
									{entry.columnLabels.left}
								</th>
								<th
									scope='col'
									className={cn('px-5 py-3.5', hasThirdColumn ? 'w-[25%]' : 'w-[35%]')}
								>
									{entry.columnLabels.right}
								</th>
								{hasThirdColumn && (
									<th
										scope='col'
										className='w-[25%] bg-[#f5f8ff]/80 px-5 py-3.5 text-[#005bff]'
									>
										{entry.columnLabels.third}
									</th>
								)}
							</tr>
						</thead>
						<tbody className='divide-y divide-zinc-200/75 text-sm'>
							{entry.billing.rows.map((row) => (
								<tr key={row.scenario}>
									<th
										scope='row'
										className='px-5 py-4 align-top font-normal'
									>
										<div className='font-medium text-[#171717]'>{row.scenario}</div>
										<div className='mt-1 text-xs leading-relaxed text-zinc-500'>{row.spec}</div>
									</th>
									<td
										className={cn(
											'px-5 py-4 align-top',
											highlightLeft ? 'bg-[#f5f8ff]/65' : 'bg-white',
										)}
									>
										{row.winner === 'left' && (
											<div className='mb-1.5'>
												<WinnerBadge
													label={row.winnerLabel ?? '更优'}
													tone={highlightLeft ? 'brand' : 'neutral'}
												/>
											</div>
										)}
										<div className='font-semibold whitespace-nowrap text-[#171717] tabular-nums'>
											{row.leftCost}
										</div>
										<p className='mt-1 text-xs leading-relaxed text-zinc-600'>{row.leftDetail}</p>
									</td>
									<td className='bg-white px-5 py-4 align-top'>
										{row.winner === 'right' && (
											<div className='mb-1.5'>
												<WinnerBadge
													label={row.winnerLabel ?? '更优'}
													tone='neutral'
												/>
											</div>
										)}
										<div className='font-semibold whitespace-nowrap text-[#171717] tabular-nums'>
											{row.rightCost}
										</div>
										<p className='mt-1 text-xs leading-relaxed text-zinc-600'>{row.rightDetail}</p>
									</td>
									{hasThirdColumn && (
										<td className='bg-[#f5f8ff]/65 px-5 py-4 align-top'>
											{row.winner === 'third' && (
												<div className='mb-1.5'>
													<WinnerBadge
														label={row.winnerLabel ?? '更优'}
														tone='brand'
													/>
												</div>
											)}
											<div className='font-semibold whitespace-nowrap text-[#171717] tabular-nums'>
												{row.thirdCost}
											</div>
											<p className='mt-1 text-xs leading-relaxed text-zinc-600'>
												{row.thirdDetail}
											</p>
										</td>
									)}
								</tr>
							))}
						</tbody>
					</table>
				</div>

				<p className='mt-3.5 text-xs leading-relaxed text-zinc-500'>{entry.billing.footnote}</p>

				{entry.contextualLink && (
					<div className='mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#005bff]/20 bg-[#f5f8ff]/55 px-5 py-4.5 sm:flex-row sm:items-center sm:px-6'>
						<div className='min-w-0'>
							<div className='text-sm font-semibold text-[#171717]'>{entry.contextualLink.label}</div>
							<p className='mt-1 text-xs leading-relaxed text-zinc-600 sm:text-sm'>
								{entry.contextualLink.description}
							</p>
						</div>
						<Link
							href={entry.contextualLink.href}
							className='inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-[#171717] px-4 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-black active:bg-black sm:text-sm'
						>
							{entry.contextualLink.ctaLabel} →
						</Link>
					</div>
				)}
			</div>
		</section>
	);
}

export default async function CompareDetailPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
	const { locale, slug } = await params;
	const entry = getComparePageBySlug(slug);
	if (!entry) {
		notFound();
	}

	const isZh = isRoutingLocale(locale) && getPrimaryLocale(locale) === 'zh';
	const jsonLd = buildCompareDetailJsonLd(entry);
	const relatedPages = getRelatedComparePages(entry.slug);
	const [leftBrandId, rightBrandId] = entry.brands;
	const highlightLeft = entry.highlightColumn === 'left';
	const isPositiveVerdict = entry.card.verdict.tone === 'positive';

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
				aria-labelledby='compare-detail-heading'
				className='mx-auto w-full max-w-[1000px] px-5 pt-8 pb-11 sm:px-6 sm:pt-12 sm:pb-12'
			>
				<Link
					href={COMPARE_HUB_PATH}
					className='inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 transition-colors hover:text-[#171717]'
				>
					<span aria-hidden='true'>←</span>
					<span>返回全部对比</span>
				</Link>

				<div className='mt-5 flex flex-wrap items-center gap-2.5'>
					<span className='inline-flex items-center gap-2 rounded-full border border-zinc-200/85 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-[0_1px_2px_rgba(0,0,0,0.03)]'>
						<CompareBrandMark
							brandId={leftBrandId}
							size={15}
						/>
						<span
							aria-hidden='true'
							className='text-zinc-300'
						>
							/
						</span>
						<CompareBrandMark
							brandId={rightBrandId}
							size={15}
						/>
						<span className='pl-0.5 text-zinc-600'>{entry.hero.eyebrow}</span>
					</span>

					<span
						className={cn(
							'inline-flex items-center rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap',
							isPositiveVerdict
								? 'bg-[#f5f8ff] text-[#005bff] ring-1 ring-[#005bff]/20 ring-inset'
								: 'bg-zinc-100 text-zinc-700 ring-1 ring-zinc-200/85 ring-inset',
						)}
					>
						{entry.card.verdict.label}
					</span>
				</div>

				<h1
					id='compare-detail-heading'
					className='mt-4 max-w-4xl text-[28px] leading-[1.22] font-semibold tracking-tight text-pretty text-[#171717] sm:text-[38px]'
				>
					{entry.hero.h1}
				</h1>

				<p className='mt-4 max-w-[760px] text-[15.5px] leading-[1.7] text-zinc-600 sm:text-[17px]'>
					{entry.hero.lead}
				</p>

				<div className='mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-zinc-500 sm:text-[13px]'>
					<span className='inline-flex items-center gap-1.5'>
						<span
							aria-hidden='true'
							className='size-1.5 rounded-full bg-emerald-500'
						/>
						<span>核查于 {entry.verifiedDateZh}</span>
					</span>
					<span
						aria-hidden='true'
						className='text-zinc-300'
					>
						·
					</span>
					<a
						href='#sources'
						className='font-medium text-[#005bff] underline-offset-4 hover:underline'
					>
						查看官方文档来源（{entry.sources.length} 条）↓
					</a>
				</div>

				<div className='mt-6 flex flex-wrap items-center gap-2.5 sm:gap-3'>
					{entry.kind === 'versus' ? (
						<>
							<a
								href='#matrix'
								className='inline-flex h-10 items-center justify-center rounded-full bg-[#171717] px-4.5 text-sm font-medium whitespace-nowrap text-white transition-colors hover:bg-black active:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] sm:px-5'
							>
								查看 {entry.matrix.rows.length} 维对比 ↓
							</a>
							<a
								href='#billing'
								className='inline-flex h-10 items-center justify-center rounded-full border border-zinc-300 bg-white px-4.5 text-sm font-medium whitespace-nowrap text-zinc-700 transition-colors hover:border-zinc-400 hover:text-[#171717] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] sm:px-5'
							>
								对比月账单 ↓
							</a>
							<Link
								href={buildCompareDownloadHref(entry.slug)}
								data-track='cta_click'
								data-track-label={`compare_${entry.slug}_hero_download`}
								className='inline-flex h-10 items-center justify-center rounded-full bg-[#171717] px-4.5 text-sm font-medium whitespace-nowrap text-white transition-colors hover:bg-black active:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] sm:px-5'
							>
								下载 Sealos
							</Link>
						</>
					) : (
						<>
							<Link
								href={buildCompareDownloadHref(entry.slug)}
								data-track='cta_click'
								data-track-label={`compare_${entry.slug}_hero_download`}
								className='inline-flex h-10 items-center justify-center rounded-full bg-[#171717] px-4.5 text-sm font-medium whitespace-nowrap text-white transition-colors hover:bg-black active:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] sm:px-5'
							>
								下载 Sealos
							</Link>
							<a
								href='#matrix'
								className='inline-flex h-10 items-center justify-center rounded-full border border-zinc-300 bg-white px-4.5 text-sm font-medium whitespace-nowrap text-zinc-700 transition-colors hover:border-zinc-400 hover:text-[#171717] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] sm:px-5'
							>
								查看 {entry.matrix.rows.length} 维对比 ↓
							</a>
						</>
					)}
				</div>
				<p className='mt-3 text-xs font-medium text-[#404040]'>
					首次下载登录并完成实名，赠{' '}
					<span className='font-semibold text-[#005bff]'>¥{COMPARE_WELCOME_CREDIT_CNY}</span> 余额
				</p>
			</section>

			<section
				id='conclusions'
				aria-labelledby='compare-conclusions-heading'
				className='scroll-mt-20 border-t border-zinc-200/75 bg-white py-12 sm:py-14'
			>
				<div className='mx-auto w-full max-w-[1000px] px-5 sm:px-6'>
					<div className='max-w-2xl'>
						<h2
							id='compare-conclusions-heading'
							className='text-2xl leading-tight font-semibold tracking-tight text-[#171717] sm:text-[28px]'
						>
							{entry.conclusions.heading}
						</h2>
						<p className='mt-2.5 text-sm leading-relaxed text-zinc-600 sm:text-[15px]'>
							{entry.conclusions.subtitle}
						</p>
					</div>

					<div className='mt-7 grid grid-cols-1 gap-5 md:grid-cols-2'>
						<DecisionCard column={entry.conclusions.left} />
						<DecisionCard column={entry.conclusions.right} />
					</div>

					{entry.conclusions.thirdOption && (
						<article className='mt-5 rounded-2xl border border-[#005bff]/25 bg-[#f5f8ff]/50 p-6 sm:p-7'>
							<div className='flex flex-wrap items-center gap-2.5'>
								<span className='inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-[#005bff]/20 bg-white'>
									<CompareBrandMark
										brandId='sealos'
										size={15}
									/>
								</span>
								<span className='text-xs font-medium text-[#005bff]'>
									{entry.conclusions.thirdOption.eyebrow}
								</span>
							</div>

							<h3 className='mt-3 text-lg leading-snug font-semibold tracking-tight text-[#171717] sm:text-[19px]'>
								{entry.conclusions.thirdOption.title}
							</h3>

							<p className='mt-2.5 max-w-3xl text-sm leading-[1.7] text-zinc-600'>
								{entry.conclusions.thirdOption.summary}
							</p>

							<ul className='mt-5 grid grid-cols-1 gap-3.5 border-t border-[#005bff]/15 pt-5 md:grid-cols-3'>
								{entry.conclusions.thirdOption.points.map((point) => (
									<li
										key={point}
										className='flex items-start gap-2.5 text-sm leading-[1.65] text-zinc-700'
									>
										<span
											aria-hidden='true'
											className='mt-2 size-1.5 shrink-0 rounded-full bg-[#005bff]'
										/>
										<span>{point}</span>
									</li>
								))}
							</ul>

							<div className='mt-5 flex flex-wrap items-center gap-4 border-t border-[#005bff]/15 pt-4 text-sm'>
								<Link
									href={entry.conclusions.thirdOption.primaryLink.href}
									className='font-medium text-[#005bff] underline-offset-4 hover:underline'
								>
									{entry.conclusions.thirdOption.primaryLink.label} →
								</Link>
								<Link
									href={entry.conclusions.thirdOption.secondaryLink.href}
									className='text-zinc-600 underline-offset-4 transition-colors hover:text-[#171717] hover:underline'
								>
									{entry.conclusions.thirdOption.secondaryLink.label}
								</Link>
							</div>
						</article>
					)}
				</div>
			</section>

			<section
				id='matrix'
				aria-labelledby='compare-matrix-heading'
				className='scroll-mt-20 border-t border-zinc-200/75 bg-[#fafafa] py-12 sm:py-14'
			>
				<div className='mx-auto w-full max-w-[1000px] px-5 sm:px-6'>
					<div className='max-w-2xl'>
						<h2
							id='compare-matrix-heading'
							className='text-2xl leading-tight font-semibold tracking-tight text-[#171717] sm:text-[28px]'
						>
							{entry.matrix.heading}
						</h2>
						<p className='mt-2.5 text-sm leading-relaxed text-zinc-600 sm:text-[15px]'>
							{entry.matrix.subtitle}
						</p>
					</div>

					<div className='mt-5 space-y-3.5 md:hidden'>
						{entry.matrix.rows.map((row) => (
							<article
								key={row.dimension}
								className='rounded-2xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)]'
							>
								<h3 className='text-[15px] leading-snug font-semibold text-[#171717]'>
									{row.dimension}
								</h3>

								<div className='mt-3 space-y-2.5'>
									<div
										className={cn(
											'rounded-xl border p-3.5',
											highlightLeft
												? 'border-[#005bff]/20 bg-[#f5f8ff]/55'
												: 'border-zinc-200/75 bg-[#fafafa]',
										)}
									>
										<div className='flex items-center justify-between gap-2'>
											<span
												className={cn(
													'text-xs font-semibold',
													highlightLeft ? 'text-[#005bff]' : 'text-zinc-600',
												)}
											>
												{entry.columnLabels.left}
											</span>
											{row.winner === 'left' && (
												<WinnerBadge
													label={row.winnerLabel ?? '更优'}
													tone={highlightLeft ? 'brand' : 'neutral'}
												/>
											)}
										</div>
										<p className='mt-1.5 text-[13.5px] leading-[1.65] text-zinc-700'>
											{row.leftValue}
										</p>
									</div>

									<div className='rounded-xl border border-zinc-200/75 bg-[#fafafa] p-3.5'>
										<div className='flex items-center justify-between gap-2'>
											<span className='text-xs font-semibold text-zinc-600'>
												{entry.columnLabels.right}
											</span>
											{row.winner === 'right' && (
												<WinnerBadge
													label={row.winnerLabel ?? '更优'}
													tone='neutral'
												/>
											)}
										</div>
										<p className='mt-1.5 text-[13.5px] leading-[1.65] text-zinc-700'>
											{row.rightValue}
										</p>
									</div>
								</div>
							</article>
						))}
					</div>

					<div className='mt-6 hidden overflow-x-auto rounded-2xl border border-zinc-200/85 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] md:block'>
						<table className='w-full min-w-[640px] border-collapse text-left'>
							<thead>
								<tr className='border-b border-zinc-200/80 bg-[#fafafa] text-xs font-medium tracking-wide text-zinc-500'>
									<th
										scope='col'
										className='w-[22%] px-5 py-3.5'
									>
										对比维度
									</th>
									<th
										scope='col'
										className={cn(
											'w-[39%] px-5 py-3.5',
											highlightLeft && 'bg-[#f5f8ff]/80 text-[#005bff]',
										)}
									>
										{entry.columnLabels.left}
									</th>
									<th
										scope='col'
										className='w-[39%] px-5 py-3.5'
									>
										{entry.columnLabels.right}
									</th>
								</tr>
							</thead>
							<tbody className='divide-y divide-zinc-200/75 text-sm'>
								{entry.matrix.rows.map((row) => (
									<tr key={row.dimension}>
										<th
											scope='row'
											className='px-5 py-4 align-top font-medium text-[#171717]'
										>
											{row.dimension}
										</th>
										<td
											className={cn(
												'px-5 py-4 align-top leading-[1.68] text-zinc-700',
												highlightLeft ? 'bg-[#f5f8ff]/65' : 'bg-white',
											)}
										>
											{row.winner === 'left' && (
												<div className='mb-1.5'>
													<WinnerBadge
														label={row.winnerLabel ?? '更优'}
														tone={highlightLeft ? 'brand' : 'neutral'}
													/>
												</div>
											)}
											<p className='m-0'>{row.leftValue}</p>
										</td>
										<td className='bg-white px-5 py-4 align-top leading-[1.68] text-zinc-700'>
											{row.winner === 'right' && (
												<div className='mb-1.5'>
													<WinnerBadge
														label={row.winnerLabel ?? '更优'}
														tone='neutral'
													/>
												</div>
											)}
											<p className='m-0'>{row.rightValue}</p>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</div>
			</section>

			{renderBillingSection(entry)}

			<section
				id='deep-dive'
				aria-labelledby='compare-deep-dive-heading'
				className='scroll-mt-20 border-t border-zinc-200/75 bg-[#fafafa] py-12 sm:py-14'
			>
				<div className='mx-auto w-full max-w-[1000px] px-5 sm:px-6'>
					<div className='max-w-2xl'>
						<h2
							id='compare-deep-dive-heading'
							className='text-2xl leading-tight font-semibold tracking-tight text-[#171717] sm:text-[28px]'
						>
							{entry.deepDives.heading}
						</h2>
						<p className='mt-2.5 text-sm leading-relaxed text-zinc-600 sm:text-[15px]'>
							{entry.deepDives.subtitle}
						</p>
					</div>

					<div className='mt-7 space-y-5'>
						{entry.deepDives.items.map((item) => (
							<article
								key={item.id}
								className='rounded-2xl border border-zinc-200/80 bg-white p-6 sm:p-7'
							>
								<span className='font-mono text-xs font-medium text-[#005bff]'>{item.dimension}</span>
								<h3 className='mt-2 text-lg leading-snug font-semibold tracking-tight text-[#171717] sm:text-[19px]'>
									{item.headline}
								</h3>
								<p className='mt-1.5 text-sm leading-relaxed text-zinc-500'>{item.summary}</p>

								<div className='mt-5 grid grid-cols-1 gap-4 md:grid-cols-2'>
									<div
										className={cn(
											'rounded-xl border p-4.5',
											highlightLeft
												? 'border-[#005bff]/20 bg-[#f5f8ff]/45'
												: 'border-zinc-200/75 bg-[#fafafa]',
										)}
									>
										<div className='text-sm font-semibold text-[#171717]'>{item.leftTitle}</div>
										<p className='mt-2 text-sm leading-[1.7] text-zinc-600'>{item.leftBody}</p>
									</div>

									<div className='rounded-xl border border-zinc-200/75 bg-[#fafafa] p-4.5'>
										<div className='text-sm font-semibold text-[#171717]'>{item.rightTitle}</div>
										<p className='mt-2 text-sm leading-[1.7] text-zinc-600'>{item.rightBody}</p>
									</div>
								</div>

								{item.sealosNote && (
									<p className='mt-4 rounded-xl border border-[#005bff]/15 bg-[#f5f8ff]/50 px-4 py-3 text-xs leading-relaxed text-zinc-700 sm:text-[13px]'>
										<strong className='font-medium text-[#005bff]'>Sealos 参考：</strong>
										{item.sealosNote}
									</p>
								)}
							</article>
						))}
					</div>
				</div>
			</section>

			<section
				id='faq'
				aria-labelledby='compare-faq-heading'
				className='scroll-mt-20 border-t border-zinc-200/75 bg-white py-12 sm:py-14'
			>
				<div className='mx-auto w-full max-w-[1000px] px-5 sm:px-6'>
					<div className='max-w-2xl'>
						<h2
							id='compare-faq-heading'
							className='text-2xl leading-tight font-semibold tracking-tight text-[#171717] sm:text-[28px]'
						>
							常见问题
						</h2>
						<p className='mt-2.5 text-sm leading-relaxed text-zinc-600 sm:text-[15px]'>
							围绕真实迁移、商业条款、节点备案与长期账单的高频疑问解答。
						</p>
					</div>

					<div className='mt-7 w-full overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]'>
						{entry.faqs.map((faq, index) => (
							<details
								key={faq.question}
								open={index === 0}
								className={cn(faqStyles['item'], 'group border-b border-zinc-200/75 last:border-b-0')}
							>
								<summary className='focus-visible:outline-brand flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4.5 text-[15px] leading-snug font-medium text-[#171717] transition-colors hover:bg-[#fafafa] focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-6 sm:text-[15.5px] [&::-webkit-details-marker]:hidden'>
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
								<p className='m-0 pr-6 pb-5 pl-[48px] text-sm leading-[1.75] text-zinc-600 sm:pr-8 sm:pl-[56px]'>
									{faq.answer}
								</p>
							</details>
						))}
					</div>
				</div>
			</section>

			<section
				id='sources'
				aria-labelledby='compare-sources-heading'
				className='scroll-mt-20 border-t border-zinc-200/75 bg-[#fafafa] py-12 sm:py-14'
			>
				<div className='mx-auto w-full max-w-[1000px] px-5 sm:px-6'>
					<div className='max-w-2xl'>
						<h2
							id='compare-sources-heading'
							className='text-2xl leading-tight font-semibold tracking-tight text-[#171717] sm:text-[28px]'
						>
							官方信息来源与核查说明
						</h2>
						<p className='mt-2.5 text-sm leading-relaxed text-zinc-600 sm:text-[15px]'>
							本页所有套餐配额、区域列表与资源单价均于 {entry.verifiedDateZh} 核查自以下官方直链。
						</p>
					</div>

					<ol className='mt-6 divide-y divide-zinc-200/75 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white'>
						{entry.sources.map((source, index) => {
							const internal = isInternalSiteUrl(source.url);
							const internalPath = internal ? source.url.slice(SITE_URL.length) || '/' : source.url;

							return (
								<li
									key={source.url}
									className='flex flex-col gap-1.5 px-5 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:px-6'
								>
									<div className='min-w-0'>
										<div className='flex flex-wrap items-center gap-2'>
											<span className='font-mono text-xs text-zinc-400 tabular-nums'>
												{String(index + 1).padStart(2, '0')}
											</span>
											<span className='inline-flex items-center rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-zinc-600'>
												{source.publisher}
											</span>
											{internal ? (
												<Link
													href={internalPath}
													className='text-sm font-medium text-[#171717] underline-offset-4 transition-colors hover:text-[#005bff] hover:underline'
												>
													{source.label}
												</Link>
											) : (
												<a
													href={source.url}
													target='_blank'
													rel='noopener noreferrer'
													className='text-sm font-medium text-[#171717] underline-offset-4 transition-colors hover:text-[#005bff] hover:underline'
												>
													{source.label} ↗
												</a>
											)}
										</div>
										<p className='mt-1 pl-6 text-xs leading-relaxed text-zinc-500'>{source.note}</p>
									</div>
								</li>
							);
						})}
					</ol>

					<p className='mt-4 text-xs leading-relaxed text-zinc-500'>{entry.disclaimer}</p>
				</div>
			</section>

			<section className='border-t border-zinc-200/75 bg-white py-12 sm:py-14'>
				<div className='mx-auto w-full max-w-[1000px] px-5 sm:px-6'>
					{entry.relatedReads && entry.relatedReads.length > 0 && (
						<div className='mb-10'>
							<div className='mb-4 flex flex-wrap items-baseline justify-between gap-2'>
								<h2 className='text-xl font-semibold tracking-tight text-[#171717]'>延伸阅读</h2>
								<Link
									href='/blog'
									className='text-sm font-medium text-[#005bff] underline-offset-4 hover:underline'
								>
									更多技术实践 →
								</Link>
							</div>
							<div className='grid grid-cols-1 gap-3.5 md:grid-cols-3'>
								{entry.relatedReads.map((read) => (
									<Link
										key={read.href}
										href={read.href}
										className='group flex h-full flex-col justify-between rounded-xl border border-zinc-200/80 bg-[#fafafa] p-4 transition-colors hover:border-[#005bff]/40 hover:bg-white'
									>
										<div>
											<h3 className='text-sm leading-snug font-semibold text-[#171717] transition-colors group-hover:text-[#005bff]'>
												{read.label}
											</h3>
											<p className='mt-1.5 text-xs leading-relaxed text-zinc-500'>{read.note}</p>
										</div>
										<span className='mt-3 text-xs font-medium text-[#005bff]'>阅读原文 →</span>
									</Link>
								))}
							</div>
						</div>
					)}

					{relatedPages.length > 0 && (
						<div className='mb-10'>
							<div className='mb-5 flex flex-wrap items-baseline justify-between gap-2'>
								<h2 className='text-xl font-semibold tracking-tight text-[#171717]'>
									继续对比其他平台
								</h2>
								<Link
									href={COMPARE_HUB_PATH}
									className='text-sm font-medium text-[#005bff] underline-offset-4 hover:underline'
								>
									查看全部对比 →
								</Link>
							</div>
							<div className='grid grid-cols-1 gap-5 md:grid-cols-2'>
								{relatedPages.map((related) => (
									<CompareCard
										key={related.slug}
										entry={related}
									/>
								))}
							</div>
						</div>
					)}

					<CompareBottomCta trackSource={entry.slug} />
				</div>
			</section>
		</div>
	);
}
