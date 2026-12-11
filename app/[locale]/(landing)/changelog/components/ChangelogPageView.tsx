import { Geist } from 'next/font/google';
import {
	buildChangelogPageHref,
	buildChangelogPaginationTokens,
	sliceChangelogReleasesForPage,
} from '@/libs/changelog/pagination';
import type { ChangelogReleaseEntry } from '@/libs/changelog/releases';
import { ReleaseNotesBody } from '@/libs/components/ReleaseNotesBody';
import { Link } from '@/libs/i18n/navigation';
import { CHANGELOG_META } from '@/libs/seo/changelog';
import { serializeJsonLd } from '@/libs/seo/site';
import { cn } from '@/libs/utils/styling';

const geist = Geist({ subsets: ['latin'], display: 'swap' });

export function ChangelogPageView({
	releases,
	currentPage,
	totalPages,
	isZh,
	jsonLd,
}: {
	releases: readonly ChangelogReleaseEntry[];
	currentPage: number;
	totalPages: number;
	isZh: boolean;
	jsonLd: Record<string, unknown>;
}) {
	const latest = releases[0];
	const pageReleases = sliceChangelogReleasesForPage(releases, currentPage);
	const paginationTokens = buildChangelogPaginationTokens(currentPage, totalPages);
	const downloadsHref =
		currentPage > 1 ? `/downloads?from=/changelog/page/${currentPage}` : '/downloads?from=/changelog';

	return (
		<div className={cn(geist.className, 'relative w-full overflow-x-clip bg-[#fafafa] text-[#171717]')}>
			{isZh && (
				<script
					type='application/ld+json'
					// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data serialized with serializeJsonLd
					dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
				/>
			)}

			<div
				aria-hidden='true'
				className='pointer-events-none absolute inset-x-0 top-0 h-[440px] opacity-65'
				style={{
					backgroundImage:
						'linear-gradient(rgb(0 0 0 / 7%) 1px, transparent 1px), linear-gradient(90deg, rgb(0 0 0 / 7%) 1px, transparent 1px)',
					backgroundSize: '58.536px 58.536px',
					backgroundPosition: 'top center',
					maskImage: 'linear-gradient(#000 0%, transparent 100%)',
					WebkitMaskImage: 'linear-gradient(#000 0%, transparent 100%)',
				}}
			/>

			<header className='relative mx-auto w-full max-w-[1164px] px-5 pt-10 pb-8 sm:px-8 sm:pt-14 sm:pb-10'>
				<nav
					aria-label='面包屑导航'
					className='mb-6 flex flex-wrap items-center gap-2 text-[13px] text-zinc-400'
				>
					<Link
						href='/'
						className='transition-colors hover:text-[#171717]'
					>
						首页
					</Link>
					<span aria-hidden='true'>/</span>
					<Link
						href={downloadsHref}
						data-track='cta_click'
						data-track-label='changelog_breadcrumb_downloads'
						className='transition-colors hover:text-[#171717]'
					>
						下载 Sealos
					</Link>
					<span aria-hidden='true'>/</span>
					{currentPage > 1 ? (
						<>
							<Link
								href='/changelog'
								className='transition-colors hover:text-[#171717]'
							>
								更新日志
							</Link>
							<span aria-hidden='true'>/</span>
							<span className='text-zinc-600'>第 {currentPage} 页</span>
						</>
					) : (
						<span className='text-zinc-600'>更新日志</span>
					)}
				</nav>

				<div className='flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between'>
					<div>
						<h1 className='text-[34px] leading-[1.15] font-semibold tracking-[-0.03em] text-[#171717] sm:text-[46px]'>
							{CHANGELOG_META.h1}
						</h1>
						<p className='mt-3 max-w-[600px] text-[15.5px] leading-[1.65] text-[#71717a] sm:text-[16.5px]'>
							{CHANGELOG_META.lead}
						</p>
						{latest && (
							<div className='mt-4 flex flex-wrap items-center gap-2.5 text-[13px] text-zinc-500 tabular-nums'>
								<span className='rounded-full bg-[#f5f8ff] px-2.5 py-0.5 font-medium text-[#005bff] ring-1 ring-[#005bff]/15 ring-inset'>
									最新 {latest.tag}
								</span>
								{latest.publishedAt && (
									<span className='font-mono text-zinc-400'>{latest.publishedAt}</span>
								)}
								<span
									aria-hidden='true'
									className='text-zinc-300'
								>
									·
								</span>
								<span>
									共 {releases.length} 个正式版本 · 第 {currentPage} / {totalPages} 页
								</span>
							</div>
						)}
					</div>

					<div className='shrink-0'>
						<Link
							href={downloadsHref}
							data-track='cta_click'
							data-track-label='changelog_header_downloads'
							className='inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#171717] px-6 text-[14px] font-medium text-white transition-colors hover:bg-black active:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
						>
							<span>下载最新版 Sealos</span>
							<span aria-hidden='true'>→</span>
						</Link>
					</div>
				</div>

				{pageReleases.length > 1 && (
					<nav
						aria-label='本页版本目录'
						className='mt-8 flex flex-wrap items-center gap-1.5 border-y border-zinc-200/80 py-3.5'
					>
						<span className='mr-1.5 text-xs font-medium text-zinc-400'>本页版本</span>
						{pageReleases.map((release) => (
							<a
								key={release.tag}
								href={`#${release.tag}`}
								className={cn(
									'rounded-full px-2.5 py-1 font-mono text-[12px] tabular-nums transition-colors',
									release.isLatest
										? 'bg-[#171717] font-medium text-white hover:bg-black active:bg-black'
										: 'bg-white text-zinc-600 ring-1 ring-zinc-200/90 hover:text-[#005bff] hover:ring-[#005bff]/35',
								)}
							>
								{release.tag}
							</a>
						))}
					</nav>
				)}
			</header>

			<div className='relative mx-auto w-full max-w-[1164px] px-5 pt-4 pb-16 sm:px-8 sm:pb-24'>
				<div className='space-y-10 sm:space-y-12'>
					{pageReleases.map((release) => (
						<article
							key={release.tag}
							id={release.tag}
							aria-labelledby={`release-heading-${release.tag}`}
							className='grid scroll-mt-24 grid-cols-1 gap-4 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-12'
						>
							<div className='lg:sticky lg:top-24 lg:self-start'>
								<h2
									id={`release-heading-${release.tag}`}
									className='flex flex-wrap items-center gap-2 text-[22px] leading-tight font-semibold tracking-[-0.02em] text-[#171717] tabular-nums'
								>
									<a
										href={`#${release.tag}`}
										className='transition-colors hover:text-[#005bff]'
									>
										{release.tag}
									</a>
									{release.isLatest && (
										<span className='rounded-full bg-[#f5f8ff] px-2 py-0.5 text-[11.5px] font-medium text-[#005bff] ring-1 ring-[#005bff]/15 ring-inset'>
											最新
										</span>
									)}
								</h2>

								{release.publishedAt && (
									<time
										dateTime={release.publishedAt}
										className='mt-1.5 block font-mono text-[13px] text-zinc-400 tabular-nums'
									>
										{release.publishedAt}
									</time>
								)}

								{release.isLatest && (
									<Link
										href={downloadsHref}
										data-track='cta_click'
										data-track-label='changelog_release_downloads'
										className='mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-[#005bff] hover:underline'
									>
										<span>下载此版本</span>
										<span aria-hidden='true'>→</span>
									</Link>
								)}
							</div>

							<div className='rounded-2xl border border-zinc-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-7'>
								<ReleaseNotesBody sections={release.sections} />
							</div>
						</article>
					))}
				</div>

				{totalPages > 1 && (
					<nav
						aria-label='更新日志分页'
						className='mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200/80 pt-8'
					>
						<div>
							{currentPage > 1 ? (
								<Link
									href={buildChangelogPageHref(currentPage - 1)}
									rel='prev'
									className='inline-flex h-10 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 text-[13.5px] font-medium text-[#171717] transition-colors hover:border-zinc-300 hover:bg-zinc-50'
								>
									<span aria-hidden='true'>←</span>
									<span>上一页</span>
								</Link>
							) : (
								<span
									aria-disabled='true'
									className='inline-flex h-10 items-center gap-1.5 rounded-full border border-zinc-200/60 bg-zinc-50 px-4 text-[13.5px] text-zinc-400 select-none'
								>
									<span aria-hidden='true'>←</span>
									<span>上一页</span>
								</span>
							)}
						</div>

						<div className='flex items-center gap-1.5 tabular-nums'>
							{paginationTokens.map((token) =>
								typeof token === 'number' ? (
									<Link
										key={token}
										href={buildChangelogPageHref(token)}
										aria-current={token === currentPage ? 'page' : undefined}
										className={cn(
											'inline-flex size-9 items-center justify-center rounded-full text-[13.5px] font-medium transition-colors',
											token === currentPage
												? 'bg-[#171717] text-white'
												: 'border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-[#171717]',
										)}
									>
										{token}
									</Link>
								) : (
									<span
										key={token}
										aria-hidden='true'
										className='inline-flex size-9 items-center justify-center text-sm text-zinc-400'
									>
										…
									</span>
								),
							)}
						</div>

						<div>
							{currentPage < totalPages ? (
								<Link
									href={buildChangelogPageHref(currentPage + 1)}
									rel='next'
									className='inline-flex h-10 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 text-[13.5px] font-medium text-[#171717] transition-colors hover:border-zinc-300 hover:bg-zinc-50'
								>
									<span>下一页</span>
									<span aria-hidden='true'>→</span>
								</Link>
							) : (
								<span
									aria-disabled='true'
									className='inline-flex h-10 items-center gap-1.5 rounded-full border border-zinc-200/60 bg-zinc-50 px-4 text-[13.5px] text-zinc-400 select-none'
								>
									<span>下一页</span>
									<span aria-hidden='true'>→</span>
								</span>
							)}
						</div>
					</nav>
				)}

				<section
					aria-label='下载最新版 Sealos'
					className='mt-12 flex flex-col items-start justify-between gap-5 rounded-2xl border border-zinc-200/85 bg-white px-6 py-7 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:mt-14 sm:flex-row sm:items-center sm:px-8'
				>
					<div>
						<h2 className='text-[19px] font-semibold tracking-[-0.015em] text-[#171717]'>
							获取最新版 Sealos{latest ? ` (${latest.tag})` : ''}
						</h2>
						<p className='mt-1.5 text-[14px] text-zinc-500'>
							支持 macOS（Apple 芯片 / Intel）与 Windows（64 位），首次下载登录并完成实名，赠{' '}
							<strong className='font-semibold text-[#005bff] tabular-nums'>¥10</strong> 余额。
						</p>
					</div>
					<Link
						href={downloadsHref}
						data-track='cta_click'
						data-track-label='changelog_bottom_downloads'
						className='inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#171717] px-6 text-[14px] font-medium text-white transition-colors hover:bg-black active:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
					>
						<span>前往下载页</span>
						<span aria-hidden='true'>→</span>
					</Link>
				</section>
			</div>
		</div>
	);
}
