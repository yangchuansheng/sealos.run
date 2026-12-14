'use client';

import {
	ChevronLeft,
	ChevronRight,
	Crown,
	Dices,
	Film,
	Flame,
	Gamepad2,
	Play,
	Sparkles,
	Volume2,
	VolumeX,
} from 'lucide-react';
import Image from 'next/image';
import React from 'react';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Button } from '@/libs/components/ui/button';
import { Link, useRouter } from '@/libs/i18n/navigation';
import { cn } from '@/libs/utils/styling';
import heroCss from '../../showcase/sections/HeroSection.module.css';
import { GameVoteButton } from '../components/GameVoteButton';
import { useVibeGameStore } from '../components/VibeGameStoreProvider';
import { vibegameLinks } from '../utils/vibegame.config';

const CAROUSEL_DURATION_MS = 7500;

function getRankMeta(rank: number) {
	switch (rank) {
		case 1:
			return {
				short: 'TOP 1',
				title: '人气冠军',
				stageBadge: 'bg-linear-to-r from-[#f59e0b] to-[#d97706] text-white',
				pillBadge: 'bg-[#fff6dc] text-[#925406] border-[#f6d483]',
			};
		case 2:
			return {
				short: 'TOP 2',
				title: '人气亚军',
				stageBadge: 'bg-linear-to-r from-[#64748b] to-[#475569] text-white',
				pillBadge: 'bg-slate-100 text-slate-700 border-slate-200',
			};
		case 3:
			return {
				short: 'TOP 3',
				title: '人气季军',
				stageBadge: 'bg-linear-to-r from-[#c27849] to-[#9a572d] text-white',
				pillBadge: 'bg-[#fdf1e8] text-[#8c4a21] border-[#ecc6ac]',
			};
		default:
			return {
				short: `TOP ${rank}`,
				title: '热门上升',
				stageBadge: 'bg-[#005bff] text-white',
				pillBadge: 'bg-[#edf3ff] text-[#005bff] border-[#c9dcff]',
			};
	}
}

export function VibeGameHero() {
	const router = useRouter();
	const { games, playEnabled, submitFormUrl } = useVibeGameStore();

	// Live real-time Top 4 popularity leaderboard drives the Steam-style top showcase
	const hotGames = React.useMemo(() => games.slice(0, 4), [games]);

	const [activeIndex, setActiveIndex] = React.useState(0);
	const [hoveredThumbIndex, setHoveredThumbIndex] = React.useState<number | null>(null);
	const [paused, setPaused] = React.useState(false);
	const [muted, setMuted] = React.useState(true);

	const safeIndex = activeIndex % Math.max(1, hotGames.length);
	const activeGame = hotGames[safeIndex];

	// Auto-advance leaderboard showcase unless user is hovering/interacting
	React.useEffect(() => {
		if (paused || hotGames.length <= 1) return;
		const timer = window.setInterval(() => {
			setActiveIndex((prev) => (prev + 1) % hotGames.length);
			setHoveredThumbIndex(null);
		}, CAROUSEL_DURATION_MS);
		return () => window.clearInterval(timer);
	}, [paused, hotGames.length]);

	if (!activeGame) return null;

	const activeRankMeta = getRankMeta(activeGame.popularityRank);
	const firstSlide = activeGame.gallery[0];
	const previewThumbs = activeGame.gallery.slice(0, 4);
	const activeSlide =
		hoveredThumbIndex !== null && previewThumbs[hoveredThumbIndex] ? previewThumbs[hoveredThumbIndex] : firstSlide;

	const goPrev = () => {
		setActiveIndex((prev) => (prev - 1 + hotGames.length) % hotGames.length);
		setHoveredThumbIndex(null);
	};

	const goNext = () => {
		setActiveIndex((prev) => (prev + 1) % hotGames.length);
		setHoveredThumbIndex(null);
	};

	const playRandom = () => {
		if (!playEnabled) return;
		const pick = games[Math.floor(Math.random() * games.length)];
		if (pick) router.push(`/vibegame/play/${pick.id}`);
	};

	return (
		<section className='relative overflow-hidden border-b border-zinc-200/80 bg-[#fafafa] text-zinc-950'>
			<div
				className={heroCss['grid']}
				aria-hidden='true'
			/>

			<div className='relative z-10 mx-auto max-w-[1280px] px-4 pt-8 pb-10 sm:px-6 sm:pt-10 sm:pb-14'>
				{/* Compact Sealos Official Contest Header */}
				<div className='flex flex-col gap-4 border-b border-zinc-200/80 pb-6 lg:flex-row lg:items-end lg:justify-between'>
					<div className='min-w-0'>
						<div className='flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-zinc-500 sm:text-sm'>
							<span className='font-medium text-zinc-700'>
								我的第一款游戏 · Vibe Game 创作大赛（第一季）
							</span>
							<span className='inline-flex items-center rounded-full bg-[#edf3ff] px-2.5 py-0.5 text-xs font-medium text-[#005bff]'>
								过审领 ¥20 算力补贴（
								{vibegameLinks.subsidyQuota === '待公布'
									? '名额待公布'
									: `限量 ${vibegameLinks.subsidyQuota} 份`}
								）
							</span>
							<a
								href='#rules'
								className='underline decoration-zinc-400 underline-offset-4 transition-colors hover:text-[#005bff]'
							>
								查看活动规则
							</a>
						</div>
						<h1 className='mt-2.5 text-2xl font-semibold tracking-tight text-zinc-950 sm:text-[34px] sm:leading-[1.18]'>
							用 AI 做出你的第一款游戏，发上 Sealos{' '}
							<span className='font-bold text-[#005bff] italic'>点开就能玩</span>
						</h1>
					</div>

					<div className='flex shrink-0 flex-wrap items-center gap-2.5'>
						<LandingOutlineButton
							href={submitFormUrl ?? undefined}
							disabled={!submitFormUrl}
						>
							{submitFormUrl ? '提交作品参赛' : '报名通道即将开启'}
						</LandingOutlineButton>
						{playEnabled && (
							<Button
								type='button'
								variant='outline'
								onClick={playRandom}
								className='h-11 rounded-full border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-800 hover:border-[#005bff] hover:text-[#005bff]'
							>
								<Dices className='size-4' />
								随机全屏试玩
							</Button>
						)}
					</div>
				</div>

				{/* Steam-Style Live Popularity Leaderboard Showcase (人气热门榜) */}
				<section
					aria-label='人气热门榜橱窗'
					className='mt-7'
					onMouseEnter={() => setPaused(true)}
					onMouseLeave={() => {
						setPaused(false);
						setHoveredThumbIndex(null);
					}}
				>
					<div className='mb-3 flex items-center justify-between gap-3'>
						<div className='flex items-center gap-2'>
							<span className='inline-flex size-6 items-center justify-center rounded-full bg-[#edf3ff] text-[#005bff]'>
								<Flame className='size-3.5 fill-current' />
							</span>
							<h2 className='text-base font-semibold tracking-tight text-zinc-950 sm:text-lg'>
								人气热门榜
							</h2>
							<span className='hidden text-xs text-zinc-400 sm:inline'>
								按综合试玩与投票实时排行 · 悬停右侧缩略图实时预览画面
							</span>
						</div>

						<div className='flex items-center gap-2'>
							<span className='text-xs font-medium text-zinc-400 tabular-nums'>
								TOP {safeIndex + 1} / {hotGames.length}
							</span>
							<button
								type='button'
								onClick={goPrev}
								aria-label='上一名热门游戏'
								className='inline-flex size-8 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition-colors hover:border-[#005bff] hover:text-[#005bff]'
							>
								<ChevronLeft className='size-4' />
							</button>
							<button
								type='button'
								onClick={goNext}
								aria-label='下一名热门游戏'
								className='inline-flex size-8 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition-colors hover:border-[#005bff] hover:text-[#005bff]'
							>
								<ChevronRight className='size-4' />
							</button>
						</div>
					</div>

					<div className='grid overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-[0_14px_40px_-14px_rgba(15,23,42,0.12)] lg:grid-cols-[minmax(0,1.58fr)_minmax(340px,1fr)]'>
						{/* Left: Dark Cinema Media Stage (16:9 contain so zero title/HUD clipping) */}
						<div className='group relative aspect-video w-full overflow-hidden bg-[#0c1018] lg:aspect-auto lg:h-full lg:min-h-[420px]'>
							{activeSlide?.type === 'video' ? (
								<video
									key={activeSlide.src}
									src={activeSlide.src}
									poster={activeSlide.poster}
									autoPlay
									muted={muted}
									loop
									playsInline
									className='absolute inset-0 size-full bg-[#0c1018] object-contain'
								/>
							) : (
								<Image
									key={activeSlide?.src ?? activeGame.coverUrl}
									src={activeSlide?.src ?? activeGame.coverUrl}
									width={1280}
									height={720}
									unoptimized
									alt={activeSlide?.caption ?? activeGame.name}
									className='absolute inset-0 size-full bg-[#0c1018] object-contain transition-transform duration-500 group-hover:scale-[1.02]'
								/>
							)}

							{/* Subtle bottom gradient for caption legibility */}
							<div
								className='pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-linear-to-t from-black/80 via-black/30 to-transparent'
								aria-hidden='true'
							/>

							{/* Top Badges (pr-14 keeps clear of top-right mute button on mobile) */}
							<div className='pointer-events-none absolute top-3.5 right-14 left-3.5 flex flex-wrap items-center gap-1.5 sm:top-4 sm:left-4 sm:gap-2'>
								<span
									className={cn(
										'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold shadow-sm',
										activeRankMeta.stageBadge,
									)}
								>
									{activeGame.popularityRank <= 3 && <Crown className='size-3.5' />}
									{activeRankMeta.short} · {activeRankMeta.title}
								</span>
								{activeSlide?.type === 'video' && (
									<span className='inline-flex items-center gap-1 rounded-full bg-zinc-950/75 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm'>
										<Film className='size-3 text-sky-400' />
										{activeSlide.duration ? `实机 ${activeSlide.duration}` : '实机演示'}
									</span>
								)}
								{activeGame.awardBadge && (
									<span className='hidden items-center gap-1 rounded-full bg-[#fff8e6]/95 px-2.5 py-1 text-xs font-semibold text-[#8a5105] shadow-xs sm:inline-flex'>
										<Sparkles className='size-3 text-amber-500' />
										{activeGame.awardBadge}
									</span>
								)}
							</div>

							{/* Video Mute Toggle */}
							{activeSlide?.type === 'video' && (
								<button
									type='button'
									onClick={() => setMuted((v) => !v)}
									aria-label={muted ? '开启声音' : '静音预览'}
									className='absolute top-3.5 right-3.5 z-20 inline-flex size-8 items-center justify-center rounded-full bg-zinc-950/72 text-white backdrop-blur-sm transition-colors hover:bg-zinc-900 sm:top-4 sm:right-4'
								>
									{muted ? <VolumeX className='size-4' /> : <Volume2 className='size-4' />}
								</button>
							)}

							{/* Clickable Stage Link + Caption */}
							<Link
								href={`/vibegame/${activeGame.id}`}
								aria-label={`进入「${activeGame.name}」游戏详情页`}
								className='absolute inset-0 z-10'
							/>
							<div className='pointer-events-none absolute inset-x-4 bottom-3.5 z-20 flex items-end justify-between gap-3 sm:bottom-4'>
								<p className='truncate text-xs font-medium text-white/90 sm:text-sm'>
									{activeSlide?.caption ?? activeGame.subtitle}
								</p>
								<span className='shrink-0 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur-md transition-colors group-hover:bg-[#005bff]'>
									查看游戏详情 →
								</span>
							</div>
						</div>

						{/* Right: Steam-Style Info Capsule & 2x2 Interactive Thumbnails */}
						<div className='flex flex-col justify-between gap-4 border-t border-zinc-100 p-5 sm:p-6 lg:border-t-0 lg:border-l'>
							<div>
								<div className='flex items-start justify-between gap-3'>
									<div className='min-w-0'>
										<h3 className='truncate text-xl font-semibold tracking-tight text-zinc-950 sm:text-2xl'>
											<Link
												href={`/vibegame/${activeGame.id}`}
												className='transition-colors hover:text-[#005bff]'
											>
												{activeGame.name}
											</Link>
										</h3>
										<p className='mt-0.5 text-xs text-zinc-500'>
											{activeGame.subtitle} · @{activeGame.author}
										</p>
									</div>
									<span className='shrink-0 rounded-md bg-[#edf3ff] px-2.5 py-1 text-xs font-semibold text-[#005bff]'>
										{activeGame.category}
									</span>
								</div>

								{/* 2x2 Steam Hover-Preview Thumbnails */}
								<div className='mt-4 grid grid-cols-2 gap-2'>
									{previewThumbs.map((slide, idx) => {
										const thumbSrc = slide.type === 'video' ? slide.poster : slide.src;
										const isActive =
											hoveredThumbIndex === idx || (hoveredThumbIndex === null && idx === 0);
										return (
											<Link
												key={`${activeGame.id}-thumb-${idx}`}
												href={`/vibegame/${activeGame.id}`}
												onMouseEnter={() => setHoveredThumbIndex(idx)}
												onFocus={() => setHoveredThumbIndex(idx)}
												className={cn(
													'relative aspect-video overflow-hidden rounded-lg border bg-zinc-900 transition-all duration-150',
													isActive
														? 'border-[#005bff] ring-2 ring-[#005bff]/25'
														: 'border-zinc-200/80 opacity-85 hover:opacity-100',
												)}
											>
												<Image
													src={thumbSrc}
													width={480}
													height={270}
													unoptimized
													alt={slide.caption}
													className='size-full object-cover'
												/>
												{slide.type === 'video' && (
													<span className='absolute inset-0 flex items-center justify-center bg-black/25'>
														<span className='inline-flex items-center gap-1 rounded-full bg-zinc-950/80 px-2 py-0.5 text-[10px] font-medium text-white'>
															<Play className='size-2.5 fill-white text-white' />
															实机
														</span>
													</span>
												)}
											</Link>
										);
									})}
								</div>

								<p className='mt-3.5 line-clamp-2 text-sm leading-relaxed text-zinc-600'>
									{activeGame.summary}
								</p>

								<div className='mt-3 flex flex-wrap gap-1.5'>
									{activeGame.tags.slice(0, 3).map((tag) => (
										<span
											key={tag}
											className='rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600'
										>
											{tag}
										</span>
									))}
									{activeGame.aiTools.map((tool) => (
										<span
											key={tool}
											className='rounded-md bg-[#edf3ff] px-2 py-0.5 text-[11px] font-medium text-[#005bff]'
										>
											{tool}
										</span>
									))}
								</div>
							</div>

							<div className='border-t border-zinc-100 pt-4'>
								<div className='mb-3 flex items-center justify-between text-xs text-zinc-500 tabular-nums'>
									<span className='inline-flex items-center gap-1.5'>
										<Gamepad2 className='size-3.5 text-zinc-400' />
										<strong className='font-semibold text-zinc-800'>{activeGame.playtests}</strong>{' '}
										次有效试玩
									</span>
									<span>
										<strong className='font-semibold text-zinc-800'>{activeGame.votes}</strong> 票 ·
										热度{' '}
										<strong className='font-semibold text-[#005bff]'>{activeGame.heatScore}</strong>
									</span>
								</div>

								<div className='flex flex-wrap items-center gap-2'>
									<Button
										asChild
										className={cn(
											'h-10 rounded-full px-4 text-sm font-semibold text-white hover:bg-[#004ce0]',
											playEnabled ? 'flex-1 bg-[#005bff]' : 'w-full bg-[#005bff]',
										)}
									>
										<Link
											href={
												playEnabled
													? `/vibegame/play/${activeGame.id}`
													: `/vibegame/${activeGame.id}`
											}
										>
											{playEnabled ? (
												<>
													<Play className='size-4 fill-white text-white' />
													全屏试玩
												</>
											) : (
												'查看详情'
											)}
										</Link>
									</Button>
									<GameVoteButton
										gameId={activeGame.id}
										name={activeGame.name}
										votes={activeGame.votes}
									/>
								</div>
							</div>
						</div>
					</div>

					{/* Bottom Live Leaderboard Selector Strip (TOP 1 – TOP 4) */}
					<div className='mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4'>
						{hotGames.map((item, idx) => {
							const active = idx === safeIndex;
							const meta = getRankMeta(item.popularityRank);
							return (
								<button
									key={item.id}
									type='button'
									onClick={() => {
										setActiveIndex(idx);
										setHoveredThumbIndex(null);
									}}
									aria-pressed={active}
									className={cn(
										'group flex items-center gap-2.5 rounded-xl border p-2 text-left transition-all',
										active
											? 'border-[#005bff] bg-white shadow-xs ring-2 ring-[#005bff]/12'
											: 'border-zinc-200/80 bg-white/70 hover:border-zinc-300 hover:bg-white',
									)}
								>
									<div className='relative h-11 w-16 shrink-0 overflow-hidden rounded-md bg-zinc-900'>
										<Image
											src={item.coverUrl}
											width={240}
											height={135}
											unoptimized
											alt={item.name}
											className='size-full object-cover'
										/>
										{item.gallery.some((s) => s.type === 'video') && (
											<span className='absolute right-1 bottom-1 rounded bg-black/75 p-0.5 text-white'>
												<Film className='size-2.5' />
											</span>
										)}
									</div>
									<div className='min-w-0 flex-1'>
										<div className='flex items-center gap-1.5'>
											<span
												className={cn(
													'inline-flex shrink-0 items-center rounded border px-1.5 py-0.2 text-[10px] font-bold tabular-nums',
													meta.pillBadge,
												)}
											>
												{meta.short}
											</span>
											<span className='truncate text-[11px] text-zinc-400 tabular-nums'>
												{item.votes} 票
											</span>
										</div>
										<p
											className={cn(
												'mt-1 truncate text-xs font-semibold',
												active ? 'text-[#005bff]' : 'text-zinc-800',
											)}
										>
											{item.name}
										</p>
									</div>
								</button>
							);
						})}
					</div>
				</section>
			</div>
		</section>
	);
}
