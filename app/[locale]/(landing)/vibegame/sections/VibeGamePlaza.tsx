'use client';

import { Dices, Film, Gamepad2, LayoutGrid, List, Play, Search, Share2, Sparkles, X } from 'lucide-react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import React from 'react';
import { Button } from '@/libs/components/ui/button';
import { Link, usePathname, useRouter } from '@/libs/i18n/navigation';
import { cn } from '@/libs/utils/styling';
import { filterAndSortGames, type PlazaTab, paginateGames } from '@/libs/vibegame/filters';
import { scheduleVibegameSearchSync, shouldSyncVibegameSearch } from '@/libs/vibegame/search';
import type { RankedVibegameGame } from '@/libs/vibegame/types';
import { GameVoteButton } from '../components/GameVoteButton';
import { SharePosterDialog } from '../components/SharePosterDialog';
import { useVibeGameStore } from '../components/VibeGameStoreProvider';
import { DAILY_VOTE_LIMIT, GAME_CATEGORIES, type GameCategory } from '../utils/vibegame.config';

const PLAZA_TABS: readonly { id: PlazaTab; label: string }[] = [
	{ id: 'hot', label: '人气榜' },
	{ id: 'featured', label: '官方精选' },
	{ id: 'latest', label: '最新上线' },
	{ id: 'plays', label: '最多试玩' },
];

function plazaTabFromParam(value: string | null): PlazaTab {
	return PLAZA_TABS.some((item) => item.id === value) ? (value as PlazaTab) : 'hot';
}

function plazaCategoryFromParam(value: string | null): GameCategory {
	return GAME_CATEGORIES.includes(value as GameCategory) ? (value as GameCategory) : '全部';
}

function plazaPageFromParam(value: string | null): number {
	const page = Number(value);
	return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

function PlazaGameCard({
	game,
	onShare,
	playEnabled,
}: {
	game: RankedVibegameGame;
	onShare: (game: RankedVibegameGame) => void;
	playEnabled: boolean;
}) {
	const hasVideo = game.gallery.some((slide) => slide.type === 'video');

	return (
		<article className='group relative flex flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white transition-all duration-200 hover:-translate-y-1 hover:border-[#c9d8ff] hover:shadow-[0_18px_40px_-22px_rgba(0,91,255,0.35)]'>
			<Link
				href={`/vibegame/${game.id}`}
				className='relative block aspect-video w-full overflow-hidden bg-zinc-900'
			>
				<Image
					src={game.coverUrl}
					width={1280}
					height={720}
					unoptimized
					alt={`${game.name} 封面`}
					className='size-full object-cover transition-transform duration-300 group-hover:scale-105'
				/>
				<div className='pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5'>
					<span className='rounded-full bg-zinc-950/72 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm'>
						{game.category}
					</span>
					{game.awardBadge && (
						<span className='inline-flex items-center gap-1 rounded-full bg-[#fff8e6]/95 px-2.5 py-1 text-[11px] font-semibold text-[#8a5105] shadow-xs'>
							<Sparkles className='size-3 text-amber-500' />
							{game.awardBadge}
						</span>
					)}
				</div>
				<span className='pointer-events-none absolute top-3 right-3 rounded-full bg-white/92 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 tabular-nums backdrop-blur-sm'>
					NO.{game.popularityRank}
				</span>
				{hasVideo && (
					<span className='pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-zinc-950/75 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs'>
						<Film className='size-3 text-sky-400' />
						实机视频
					</span>
				)}
				<div className='pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition-colors duration-200 group-hover:bg-black/30'>
					<span className='inline-flex translate-y-2 items-center gap-1.5 rounded-full bg-white/95 px-4 py-2 text-xs font-semibold text-zinc-900 opacity-0 shadow-lg transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100'>
						查看详情与视频
					</span>
				</div>
			</Link>

			<div className='flex flex-1 flex-col gap-3 p-5'>
				<div>
					<h3 className='text-lg font-semibold text-zinc-900 transition-colors group-hover:text-[#005bff]'>
						<Link href={`/vibegame/${game.id}`}>{game.name}</Link>
					</h3>
					<p className='mt-1.5 line-clamp-2 text-sm leading-relaxed text-zinc-500'>{game.summary}</p>
				</div>

				<div className='flex flex-wrap items-center gap-1.5'>
					<span className='text-xs font-medium text-zinc-700'>@{game.author}</span>
					<span className='text-zinc-300'>·</span>
					{game.tags.slice(0, 2).map((tag) => (
						<span
							key={tag}
							className='rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600'
						>
							{tag}
						</span>
					))}
					{game.aiTools.slice(0, 1).map((tool) => (
						<span
							key={tool}
							className='rounded-md bg-[#edf3ff] px-2 py-0.5 text-[11px] font-medium text-[#005bff]'
						>
							{tool}
						</span>
					))}
				</div>

				<div className='mt-auto flex items-center justify-between gap-2 border-t border-zinc-100 pt-3.5'>
					<div className='flex items-center gap-3 text-xs text-zinc-500 tabular-nums'>
						<span className='inline-flex items-center gap-1'>
							<Gamepad2 className='size-3.5 text-zinc-400' />
							<strong className='font-semibold text-zinc-800'>{game.playtests}</strong> 试玩
						</span>
						<span>
							<strong className='font-semibold text-zinc-800'>{game.votes}</strong> 票
						</span>
					</div>
					<div className='flex items-center gap-1.5'>
						<Link
							href={playEnabled ? `/vibegame/play/${game.id}` : `/vibegame/${game.id}`}
							title={playEnabled ? '直接全屏试玩' : '查看游戏详情'}
							aria-label={playEnabled ? `全屏试玩「${game.name}」` : `查看「${game.name}」详情`}
							className='inline-flex h-9 items-center gap-1 rounded-full bg-[#edf3ff] px-3 text-xs font-semibold text-[#005bff] transition-colors hover:bg-[#005bff] hover:text-white'
						>
							<Play className='size-3 fill-current' />
							{playEnabled ? '试玩' : '详情'}
						</Link>
						<button
							type='button'
							onClick={() => onShare(game)}
							aria-label={`分享「${game.name}」`}
							className='inline-flex size-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition-colors hover:border-[#005bff] hover:text-[#005bff]'
						>
							<Share2 className='size-4' />
						</button>
						<GameVoteButton
							gameId={game.id}
							name={game.name}
							votes={game.votes}
						/>
					</div>
				</div>
			</div>
		</article>
	);
}

function SteamListRow({
	game,
	onShare,
	playEnabled,
}: {
	game: RankedVibegameGame;
	onShare: (game: RankedVibegameGame) => void;
	playEnabled: boolean;
}) {
	const hasVideo = game.gallery.some((slide) => slide.type === 'video');

	return (
		<article className='group flex flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white transition-all duration-200 hover:border-[#c9d8ff] hover:shadow-[0_12px_32px_-18px_rgba(0,91,255,0.3)] sm:flex-row sm:items-center'>
			<Link
				href={`/vibegame/${game.id}`}
				className='relative aspect-video w-full shrink-0 overflow-hidden bg-zinc-900 sm:h-36 sm:w-64 sm:aspect-auto'
			>
				<Image
					src={game.coverUrl}
					width={640}
					height={360}
					unoptimized
					alt={game.name}
					className='size-full object-cover transition-transform duration-300 group-hover:scale-105'
				/>
				<span className='pointer-events-none absolute top-2.5 left-2.5 rounded-full bg-white/92 px-2 py-0.5 text-[11px] font-semibold text-zinc-900 tabular-nums'>
					NO.{game.popularityRank}
				</span>
				{hasVideo && (
					<span className='pointer-events-none absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-zinc-950/75 px-2 py-0.5 text-[10px] font-medium text-white'>
						<Film className='size-2.5 text-sky-400' />
						实机视频
					</span>
				)}
			</Link>

			<div className='flex min-w-0 flex-1 flex-col gap-2 p-4 sm:px-5'>
				<div className='flex flex-wrap items-center gap-2'>
					<h3 className='truncate text-base font-semibold text-zinc-950 transition-colors group-hover:text-[#005bff] sm:text-lg'>
						<Link href={`/vibegame/${game.id}`}>{game.name}</Link>
					</h3>
					<span className='rounded-full bg-[#edf3ff] px-2 py-0.5 text-[11px] font-medium text-[#005bff]'>
						{game.category}
					</span>
					{game.awardBadge && (
						<span className='inline-flex items-center gap-1 rounded-full bg-[#fff8e6] px-2 py-0.5 text-[11px] font-semibold text-[#8a5105]'>
							<Sparkles className='size-3 text-amber-500' />
							{game.awardBadge}
						</span>
					)}
				</div>
				<p className='line-clamp-2 text-sm text-zinc-500'>{game.summary}</p>
				<div className='flex flex-wrap items-center gap-1.5 text-xs text-zinc-500'>
					<span className='font-medium text-zinc-700'>@{game.author}</span>
					<span className='text-zinc-300'>·</span>
					{game.tags.slice(0, 3).map((tag) => (
						<span
							key={tag}
							className='rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-600'
						>
							{tag}
						</span>
					))}
					{game.aiTools.map((tool) => (
						<span
							key={tool}
							className='rounded bg-[#edf3ff] px-1.5 py-0.5 text-[11px] text-[#005bff]'
						>
							{tool}
						</span>
					))}
				</div>
			</div>

			<div className='flex shrink-0 items-center justify-between gap-3 border-t border-zinc-100 px-4 py-3 sm:flex-col sm:items-end sm:border-t-0 sm:border-l sm:px-5 sm:py-4'>
				<div className='text-right text-xs text-zinc-500 tabular-nums'>
					<span className='font-semibold text-zinc-900'>{game.votes}</span> 票 ·{' '}
					<span className='font-semibold text-zinc-900'>{game.playtests}</span> 试玩
				</div>
				<div className='flex items-center gap-1.5'>
					<Link
						href={playEnabled ? `/vibegame/play/${game.id}` : `/vibegame/${game.id}`}
						className='inline-flex h-9 items-center gap-1 rounded-full bg-[#005bff] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#004ce0]'
					>
						<Play className='size-3 fill-white text-white' />
						{playEnabled ? '全屏试玩' : '查看详情'}
					</Link>
					<button
						type='button'
						onClick={() => onShare(game)}
						aria-label={`分享「${game.name}」`}
						className='inline-flex size-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition-colors hover:border-[#005bff] hover:text-[#005bff]'
					>
						<Share2 className='size-4' />
					</button>
					<GameVoteButton
						gameId={game.id}
						name={game.name}
						votes={game.votes}
					/>
				</div>
			</div>
		</article>
	);
}

export function VibeGamePlaza() {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const { games, playEnabled, user, remainingVotes, logout, status, error, refresh, submitFormUrl } =
		useVibeGameStore();
	const tab = plazaTabFromParam(searchParams.get('tab'));
	const category = plazaCategoryFromParam(searchParams.get('cat'));
	const urlQuery = searchParams.get('q') ?? '';
	const [queryDraft, setQueryDraft] = React.useState(urlQuery);
	const [composing, setComposing] = React.useState(false);
	const previousUrlQueryRef = React.useRef(urlQuery);
	const page = plazaPageFromParam(searchParams.get('page'));
	const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('grid');
	const [sharingGame, setSharingGame] = React.useState<RankedVibegameGame | null>(null);

	const updateParams = React.useCallback(
		(updates: Record<string, string | null>) => {
			const params = new URLSearchParams(searchParams.toString());
			for (const [key, value] of Object.entries(updates)) {
				if (
					value === null ||
					value === '' ||
					(key === 'page' && value === '1') ||
					(key === 'tab' && value === 'hot') ||
					(key === 'cat' && value === '全部')
				) {
					params.delete(key);
				} else {
					params.set(key, value);
				}
			}
			const next = params.toString();
			router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
		},
		[pathname, router, searchParams],
	);

	React.useEffect(() => {
		if (previousUrlQueryRef.current === urlQuery) return;
		previousUrlQueryRef.current = urlQuery;
		if (!composing) setQueryDraft(urlQuery);
	}, [composing, urlQuery]);

	React.useEffect(() => {
		if (!shouldSyncVibegameSearch({ draft: queryDraft, urlValue: urlQuery, composing })) return;
		return scheduleVibegameSearchSync(queryDraft, (value) => updateParams({ q: value, page: null }));
	}, [composing, queryDraft, updateParams, urlQuery]);

	const filteredGames = React.useMemo(
		() => filterAndSortGames(games, { tab, category, query: queryDraft }),
		[games, tab, category, queryDraft],
	);
	const pagination = paginateGames(filteredGames, page, 12);
	const visibleGames = pagination.items;

	const playRandom = () => {
		if (!playEnabled) return;
		const pool = filteredGames.length > 0 ? filteredGames : games;
		const pick = pool[Math.floor(Math.random() * pool.length)];
		if (pick) router.push(`/vibegame/play/${pick.id}`);
	};

	const activeShareGame = sharingGame ? (games.find((g) => g.id === sharingGame.id) ?? sharingGame) : null;

	return (
		<section
			id='plaza'
			className='bg-[#f5f5f5] py-12 sm:py-16'
		>
			<div className='mx-auto max-w-[1280px] px-4 sm:px-6'>
				<div className='flex flex-col gap-5 pb-6'>
					<div className='flex flex-wrap items-end justify-between gap-4'>
						<div>
							<h2 className='text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl'>
								<span>全部</span>
								<span className='text-[#005bff]'>参赛游戏</span>
							</h2>
							<div className='mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-500'>
								<span>
									共 {games.length} 款作品 · 点击查看实机介绍{playEnabled ? '或直接全屏试玩' : ''}
								</span>
								{user && (
									<span className='inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-0.5 text-xs font-medium text-zinc-700 ring-1 ring-zinc-200'>
										<span>{user.name ?? 'Sealos 用户'}</span>
										<span className='text-zinc-300'>·</span>
										<span className='text-[#005bff]'>
											{remainingVotes === null
												? '投票暂不可用'
												: `今日剩余 ${remainingVotes}/${DAILY_VOTE_LIMIT} 票`}
										</span>
										<button
											type='button'
											onClick={logout}
											className='ml-1 text-zinc-400 underline-offset-2 hover:text-zinc-700 hover:underline'
										>
											退出
										</button>
									</span>
								)}
							</div>
						</div>

						<div className='flex w-full flex-wrap items-center gap-2.5 sm:w-auto'>
							<div className='relative flex h-10 flex-1 items-center rounded-full border border-zinc-200 bg-white px-3.5 focus-within:border-[#005bff] sm:w-64 sm:flex-none'>
								<Search className='size-4 shrink-0 text-zinc-400' />
								<input
									type='search'
									value={queryDraft}
									onChange={(event) => setQueryDraft(event.target.value)}
									onCompositionStart={() => setComposing(true)}
									onCompositionEnd={(event) => {
										setQueryDraft(event.currentTarget.value);
										setComposing(false);
									}}
									placeholder='搜索游戏、标签、作者或 AI 工具'
									aria-label='搜索参赛游戏'
									className='h-full w-full bg-transparent px-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400'
								/>
								{queryDraft && (
									<button
										type='button'
										onClick={() => setQueryDraft('')}
										aria-label='清空搜索'
										className='text-zinc-400 hover:text-zinc-700'
									>
										<X className='size-3.5' />
									</button>
								)}
							</div>
							<div className='inline-flex h-10 items-center rounded-full border border-zinc-200 bg-white p-1'>
								<button
									type='button'
									onClick={() => setViewMode('grid')}
									aria-pressed={viewMode === 'grid'}
									aria-label='卡片网格视图'
									title='卡片网格视图'
									className={cn(
										'inline-flex size-8 items-center justify-center rounded-full transition-colors',
										viewMode === 'grid'
											? 'bg-zinc-900 text-white'
											: 'text-zinc-500 hover:text-zinc-900',
									)}
								>
									<LayoutGrid className='size-4' />
								</button>
								<button
									type='button'
									onClick={() => setViewMode('list')}
									aria-pressed={viewMode === 'list'}
									aria-label='商店列表视图'
									title='商店列表视图'
									className={cn(
										'inline-flex size-8 items-center justify-center rounded-full transition-colors',
										viewMode === 'list'
											? 'bg-zinc-900 text-white'
											: 'text-zinc-500 hover:text-zinc-900',
									)}
								>
									<List className='size-4' />
								</button>
							</div>
							{playEnabled && (
								<Button
									type='button'
									variant='outline'
									onClick={playRandom}
									className='h-10 rounded-full border-zinc-200 bg-white px-4 text-sm font-medium hover:border-[#005bff] hover:text-[#005bff]'
								>
									<Dices className='size-4' />
									随机试玩
								</Button>
							)}
						</div>
					</div>

					{status === 'error' && error && (
						<div
							role='alert'
							className='flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900'
						>
							<span>{error}</span>
							<button
								type='button'
								onClick={() => void refresh()}
								className='rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-medium text-amber-900 hover:border-amber-400'
							>
								重试
							</button>
						</div>
					)}

					<div className='flex flex-wrap items-center justify-between gap-3'>
						<div
							role='tablist'
							aria-label='排序方式'
							className='inline-flex rounded-full bg-zinc-200/75 p-1'
						>
							{PLAZA_TABS.map((item) => {
								const active = tab === item.id;
								return (
									<button
										key={item.id}
										type='button'
										role='tab'
										aria-selected={active}
										onClick={() => updateParams({ tab: item.id, page: null })}
										className={cn(
											'rounded-full px-4 py-1.5 text-sm font-medium transition-all',
											active
												? 'bg-zinc-900 text-white shadow-xs'
												: 'text-zinc-600 hover:text-zinc-900',
										)}
									>
										{item.label}
									</button>
								);
							})}
						</div>

						<fieldset
							aria-label='按分类筛选'
							className='flex flex-wrap items-center gap-1.5 border-0 p-0'
						>
							{GAME_CATEGORIES.map((item) => {
								const active = category === item;
								return (
									<button
										key={item}
										type='button'
										aria-pressed={active}
										onClick={() => updateParams({ cat: item, page: null })}
										className={cn(
											'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
											active
												? 'border-[#005bff] bg-[#edf3ff] text-[#005bff]'
												: 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900',
										)}
									>
										{item}
									</button>
								);
							})}
						</fieldset>
					</div>
				</div>

				{games.length === 0 ? (
					<div className='flex flex-col items-center justify-center rounded-2xl border border-zinc-200 bg-white px-6 py-16 text-center'>
						<p className='text-base font-semibold text-zinc-900'>首批参赛游戏即将上架</p>
						<p className='mt-2 text-sm text-zinc-500'>
							把你的第一款网页游戏发上 Sealos，过审后即可出现在这里。
						</p>
						{submitFormUrl ? (
							<Button
								asChild
								className='mt-5 rounded-full bg-[#005bff] px-5 hover:bg-[#004ce0]'
							>
								<a
									href={submitFormUrl}
									target='_blank'
									rel='noopener noreferrer'
								>
									提交作品参赛
								</a>
							</Button>
						) : (
							<Button
								disabled
								className='mt-5 rounded-full bg-[#005bff] px-5'
							>
								报名通道即将开启
							</Button>
						)}
					</div>
				) : visibleGames.length === 0 ? (
					<div className='flex flex-col items-center justify-center rounded-2xl border border-zinc-200 bg-white px-6 py-16 text-center'>
						<p className='text-base font-semibold text-zinc-900'>没有找到匹配的游戏</p>
						<p className='mt-2 text-sm text-zinc-500'>试试切换其他分类，或清空关键词重新浏览全部作品。</p>
						<Button
							type='button'
							variant='outline'
							className='mt-5 rounded-full'
							onClick={() => {
								setQueryDraft('');
								updateParams({ cat: null, q: null, page: null });
							}}
						>
							查看全部作品
						</Button>
					</div>
				) : viewMode === 'grid' ? (
					<div className='grid gap-6 sm:grid-cols-2 lg:grid-cols-3'>
						{visibleGames.map((game) => (
							<PlazaGameCard
								key={game.id}
								game={game}
								onShare={setSharingGame}
								playEnabled={playEnabled}
							/>
						))}
					</div>
				) : (
					<div className='flex flex-col gap-3.5'>
						{visibleGames.map((game) => (
							<SteamListRow
								key={game.id}
								game={game}
								onShare={setSharingGame}
								playEnabled={playEnabled}
							/>
						))}
					</div>
				)}

				{pagination.pageCount > 1 && (
					<nav
						aria-label='游戏列表分页'
						className='mt-8 flex items-center justify-center gap-3 text-sm text-zinc-600'
					>
						<Button
							type='button'
							variant='outline'
							disabled={pagination.page === 1}
							onClick={() => updateParams({ page: String(pagination.page - 1) })}
						>
							上一页
						</Button>
						<span className='tabular-nums'>
							第 {pagination.page} / {pagination.pageCount} 页
						</span>
						<Button
							type='button'
							variant='outline'
							disabled={pagination.page === pagination.pageCount}
							onClick={() => updateParams({ page: String(pagination.page + 1) })}
						>
							下一页
						</Button>
					</nav>
				)}
			</div>

			{activeShareGame && (
				<SharePosterDialog
					open={Boolean(activeShareGame)}
					onOpenChange={(open) => {
						if (!open) setSharingGame(null);
					}}
					game={activeShareGame}
				/>
			)}
		</section>
	);
}
