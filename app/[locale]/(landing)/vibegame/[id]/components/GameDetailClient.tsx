'use client';

import {
	ArrowLeft,
	ChevronRight,
	Dices,
	ExternalLink,
	Film,
	Gamepad2,
	Keyboard,
	Maximize2,
	Play,
	Quote,
	Share2,
	Sparkles,
	Trophy,
} from 'lucide-react';
import Image from 'next/image';
import React from 'react';
import { Button } from '@/libs/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/libs/components/ui/dialog';
import { Link, useRouter } from '@/libs/i18n/navigation';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';
import type { RankedVibegameGame } from '@/libs/vibegame/types';
import { DownloadButtons } from '../../../downloads/components/DownloadButtons';
import { GameVoteButton } from '../../components/GameVoteButton';
import { SharePosterDialog } from '../../components/SharePosterDialog';
import { useVibeGameStore } from '../../components/VibeGameStoreProvider';
import { DAILY_VOTE_LIMIT } from '../../utils/vibegame.config';
import { GameMediaGallery } from './GameMediaGallery';

type GameDetailClientProps = {
	initialGame: RankedVibegameGame;
	related: RankedVibegameGame[];
	downloads: DesktopDownloads;
	downloadsEnabled: boolean;
};

export function GameDetailClient({ initialGame, related, downloads, downloadsEnabled }: GameDetailClientProps) {
	const router = useRouter();
	const { games, playEnabled, user, remainingVotes, logout, status, error, refresh, submitFormUrl } =
		useVibeGameStore();
	const game = games.find((item) => item.id === initialGame.id) ?? initialGame;
	const relatedGames = related.map((item) => games.find((candidate) => candidate.id === item.id) ?? item);

	const [shareOpen, setShareOpen] = React.useState(false);
	const [joinOpen, setJoinOpen] = React.useState(false);

	const leader = games[0];
	const listedDate = game.listedAt.slice(0, 10);

	const browseRandomGame = () => {
		const others = games.filter((item) => item.id !== game.id);
		const pick = others[Math.floor(Math.random() * others.length)];
		if (pick) router.push(`/vibegame/${pick.id}`);
	};

	return (
		<div className='min-h-screen bg-[#fafafa] pb-20 text-zinc-950'>
			<div className='mx-auto max-w-[1280px] px-4 pt-6 sm:px-6 sm:pt-8'>
				{/* Steam-Style Breadcrumb & Top Utility Row */}
				<div className='flex flex-wrap items-center justify-between gap-3'>
					<nav
						aria-label='页面导航路径'
						className='flex min-w-0 items-center gap-1.5 text-xs text-zinc-500 sm:text-sm'
					>
						<Link
							href='/vibegame'
							className='inline-flex shrink-0 items-center gap-1 font-medium text-zinc-700 transition-colors hover:text-[#005bff]'
						>
							<ArrowLeft className='size-3.5' />
							试玩广场
						</Link>
						<ChevronRight className='size-3.5 shrink-0 text-zinc-300' />
						<span className='shrink-0 text-zinc-500'>{game.category}</span>
						<ChevronRight className='size-3.5 shrink-0 text-zinc-300' />
						<span className='truncate font-medium text-zinc-900'>{game.name}</span>
					</nav>

					<div className='flex items-center gap-2'>
						<button
							type='button'
							onClick={browseRandomGame}
							className='inline-flex h-8 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:border-[#005bff] hover:text-[#005bff]'
						>
							<Dices className='size-3.5' />
							随机逛一款
						</button>
						<button
							type='button'
							onClick={() => setShareOpen(true)}
							className='inline-flex h-8 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:border-[#005bff] hover:text-[#005bff]'
						>
							<Share2 className='size-3.5' />
							分享海报
						</button>
					</div>
				</div>

				{status === 'error' && error && (
					<div
						role='alert'
						className='mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900'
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

				{/* Title Header */}
				<header className='mt-5 flex flex-wrap items-end justify-between gap-4'>
					<div>
						<div className='flex flex-wrap items-center gap-2'>
							<span className='inline-flex items-center rounded-full bg-[#005bff] px-2.5 py-0.5 text-xs font-semibold text-white'>
								人气榜 NO.{game.popularityRank}
							</span>
							<span className='rounded-full bg-[#edf3ff] px-2.5 py-0.5 text-xs font-medium text-[#005bff]'>
								{game.category}
							</span>
							{game.awardBadge && (
								<span className='inline-flex items-center gap-1 rounded-full bg-[#fff8e6] px-2.5 py-0.5 text-xs font-semibold text-[#8a5105]'>
									<Sparkles className='size-3 text-amber-500' />
									{game.awardBadge}
								</span>
							)}
						</div>
						<h1 className='mt-2.5 text-2xl font-semibold tracking-tight text-zinc-950 sm:text-4xl'>
							{game.name}
						</h1>
						<p className='mt-1 text-sm text-zinc-500 sm:text-base'>{game.subtitle}</p>
					</div>

					{user && (
						<div className='inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs text-zinc-600'>
							<span className='font-medium text-zinc-800'>{user.name ?? 'Sealos 用户'}</span>
							<span className='text-zinc-300'>·</span>
							<span className='font-medium text-[#005bff]'>
								{remainingVotes === null
									? '投票暂不可用'
									: `今日剩余 ${remainingVotes}/${DAILY_VOTE_LIMIT} 票`}
							</span>
							<button
								type='button'
								onClick={logout}
								className='text-zinc-400 hover:text-zinc-800 hover:underline'
							>
								退出
							</button>
						</div>
					)}
				</header>

				{/* Steam-Style Two-Column Top Showcase: Gallery Left + Store Capsule Right */}
				<section className='mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.62fr)_minmax(340px,1fr)]'>
					<GameMediaGallery
						slides={game.gallery}
						gameName={game.name}
					/>

					{/* Right: Steam Store Info & Primary Fullscreen Play Capsule */}
					<aside className='flex flex-col gap-4 rounded-2xl border border-zinc-200/90 bg-white p-5 shadow-[0_10px_30px_-16px_rgba(15,23,42,0.1)] sm:p-6'>
						<div className='relative aspect-video w-full overflow-hidden rounded-xl bg-zinc-900'>
							<Image
								src={game.coverUrl}
								width={640}
								height={360}
								unoptimized
								alt={`${game.name} 宣传封面`}
								className='size-full object-cover'
							/>
						</div>

						<p className='text-sm leading-relaxed text-zinc-600'>{game.summary}</p>

						{/* Steam-Style Structured Metadata */}
						<dl className='grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-y border-zinc-100 py-4 text-xs sm:text-sm'>
							<dt className='text-zinc-400'>创作者</dt>
							<dd className='font-medium text-zinc-900'>
								@{game.author}
								<span className='ml-1.5 text-xs font-normal text-zinc-400'>({game.authorRole})</span>
							</dd>

							<dt className='text-zinc-400'>综合热度</dt>
							<dd className='font-medium text-zinc-900 tabular-nums'>
								<span className='text-[#005bff]'>第 {game.popularityRank} 名</span> · {game.heatScore}{' '}
								分
							</dd>

							<dt className='text-zinc-400'>试玩与点赞</dt>
							<dd className='font-medium text-zinc-900 tabular-nums'>
								{game.playtests} 次有效试玩 · {game.votes} 票
							</dd>

							<dt className='text-zinc-400'>AI 创作工具</dt>
							<dd className='flex flex-wrap gap-1.5'>
								{game.aiTools.map((tool) => (
									<span
										key={tool}
										className='rounded bg-[#edf3ff] px-2 py-0.5 text-xs font-medium text-[#005bff]'
									>
										{tool}
									</span>
								))}
							</dd>

							<dt className='text-zinc-400'>上线日期</dt>
							<dd className='text-zinc-700 tabular-nums'>{listedDate}</dd>
						</dl>

						{/* Tags */}
						<div className='flex flex-wrap gap-1.5'>
							{game.tags.map((tag) => (
								<span
									key={tag}
									className='rounded-md border border-zinc-200/80 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-600'
								>
									{tag}
								</span>
							))}
						</div>

						{/* Prominent Fullscreen Play CTA Block */}
						<div className='rounded-xl border border-[#005bff]/20 bg-[#edf3ff]/65 p-4'>
							{playEnabled ? (
								<Button
									asChild
									size='lg'
									className='h-12 w-full rounded-full bg-[#005bff] text-base font-semibold text-white shadow-sm hover:bg-[#004ce0]'
								>
									<Link href={`/vibegame/play/${game.id}`}>
										<Maximize2 className='size-4' />
										立即全屏试玩
									</Link>
								</Button>
							) : (
								<Button
									disabled
									size='lg'
									className='h-12 w-full rounded-full bg-[#005bff] text-base font-semibold text-white'
								>
									<Maximize2 className='size-4' />
									试玩暂未开放
								</Button>
							)}
							<div className='mt-2 flex items-center justify-between text-[11px] text-zinc-500'>
								<span>{playEnabled ? '免下载 · 浏览器 3 秒即开玩' : '开放后再来体验这款作品'}</span>
								{playEnabled ? (
									<a
										href={game.url}
										target='_blank'
										rel='noopener noreferrer'
										className='inline-flex items-center gap-1 font-medium text-zinc-600 hover:text-[#005bff]'
									>
										新窗口打开
										<ExternalLink className='size-3' />
									</a>
								) : (
									<span className='font-medium text-zinc-400'>暂未开放</span>
								)}
							</div>
						</div>

						{/* Secondary Actions: Vote + Share */}
						<div className='flex items-center gap-2.5'>
							<GameVoteButton
								gameId={game.id}
								name={game.name}
								votes={game.votes}
								showCount
								className='flex-1 [&>button]:w-full'
							/>
							<Button
								type='button'
								variant='outline'
								onClick={() => setShareOpen(true)}
								className='h-9 rounded-full border-zinc-200 px-4 text-sm hover:border-[#005bff] hover:text-[#005bff]'
							>
								<Share2 className='size-4' />
								海报分享
							</Button>
						</div>
					</aside>
				</section>

				{/* Steam-Style Two-Column Detail Body */}
				<section className='mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.62fr)_minmax(340px,1fr)]'>
					{/* Left: About This Game, Highlights, Controls, Creator Note */}
					<div className='flex flex-col gap-6'>
						{/* About This Game */}
						<article className='rounded-2xl border border-zinc-200/90 bg-white p-6 sm:p-8'>
							<div className='flex items-center gap-2 border-b border-zinc-100 pb-4'>
								<Gamepad2 className='size-5 text-[#005bff]' />
								<h2 className='text-lg font-semibold text-zinc-950 sm:text-xl'>关于这款游戏</h2>
							</div>
							<div className='mt-5 space-y-4 text-sm leading-7 text-zinc-600 sm:text-base'>
								{game.aboutParagraphs.map((paragraph, idx) => (
									<p key={`${game.id}-about-${idx}`}>{paragraph}</p>
								))}
							</div>

							<h3 className='mt-8 text-sm font-semibold tracking-wide text-zinc-900'>核心玩法亮点</h3>
							<div className='mt-3.5 grid gap-3 sm:grid-cols-3'>
								{game.highlights.map((item, idx) => (
									<div
										key={item.title}
										className='rounded-xl border border-zinc-100 bg-[#fafafa] p-4'
									>
										<span className='inline-flex size-6 items-center justify-center rounded-md bg-[#edf3ff] text-xs font-semibold text-[#005bff] tabular-nums'>
											0{idx + 1}
										</span>
										<h4 className='mt-2.5 text-sm font-semibold text-zinc-900'>{item.title}</h4>
										<p className='mt-1.5 text-xs leading-relaxed text-zinc-600'>{item.detail}</p>
									</div>
								))}
							</div>
						</article>

						{/* Controls & Compatibility */}
						<article className='rounded-2xl border border-zinc-200/90 bg-white p-6 sm:p-8'>
							<div className='flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-4'>
								<div className='flex items-center gap-2'>
									<Keyboard className='size-5 text-[#005bff]' />
									<h2 className='text-lg font-semibold text-zinc-950 sm:text-xl'>玩法与操作按键</h2>
								</div>
								<div className='flex flex-wrap gap-1.5'>
									{game.platforms.map((platform) => (
										<span
											key={platform}
											className='rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600'
										>
											{platform}
										</span>
									))}
								</div>
							</div>

							<p className='mt-4 text-sm leading-relaxed text-zinc-600'>{game.controlsHint}</p>

							<ul className='mt-4 grid gap-2.5 sm:grid-cols-2'>
								{game.controls.map((control) => (
									<li
										key={control.keys}
										className='flex items-start gap-3 rounded-xl border border-zinc-100 bg-[#fafafa] p-3.5'
									>
										<kbd className='shrink-0 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-zinc-800 shadow-2xs'>
											{control.keys}
										</kbd>
										<span className='text-xs leading-relaxed text-zinc-600 sm:text-sm'>
											{control.action}
										</span>
									</li>
								))}
							</ul>
						</article>

						{/* Creator's Note */}
						<article className='rounded-2xl border border-zinc-200/90 bg-white p-6 sm:p-8'>
							<div className='flex items-center gap-2 border-b border-zinc-100 pb-4'>
								<Quote className='size-5 text-[#005bff]' />
								<h2 className='text-lg font-semibold text-zinc-950 sm:text-xl'>创作者手记</h2>
							</div>
							<blockquote className='mt-4 rounded-xl border-l-4 border-[#005bff] bg-[#f6f9ff] px-5 py-4 text-sm leading-7 text-zinc-700'>
								“{game.creatorNote}”
							</blockquote>
							<div className='mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500'>
								<span>
									—— <strong className='font-semibold text-zinc-800'>@{game.author}</strong> ·{' '}
									{game.authorRole}
								</span>
								{game.socialLinks[0] && (
									<a
										href={game.socialLinks[0]}
										target='_blank'
										rel='noopener noreferrer'
										className='inline-flex items-center gap-1 font-medium text-[#005bff] hover:underline'
									>
										查看作者社媒演示
										<ExternalLink className='size-3' />
									</a>
								)}
							</div>
						</article>
					</div>

					{/* Right Sidebar: Standing, Sealos Contest CTA, Related Games */}
					<aside className='flex flex-col gap-5'>
						<div className='rounded-2xl border border-zinc-200/90 bg-white p-6'>
							<h3 className='flex items-center gap-1.5 text-base font-semibold text-zinc-950'>
								<Trophy className='size-4 text-[#005bff]' />
								<span>助力冲榜</span>
							</h3>
							<p className='mt-2 text-sm leading-relaxed text-zinc-600'>
								{game.popularityRank === 1
									? '当前稳居人气试玩榜第 1 名！生成专属海报发给好友一起巩固榜首。'
									: leader
										? `当前排第 ${game.popularityRank} 名，距离榜首还差 ${Math.max(1, leader.heatScore - game.heatScore)} 热度分。`
										: '觉得好玩就投一票，并分享给朋友一起试玩。'}
							</p>
							<div className='mt-4 flex items-center gap-2'>
								<GameVoteButton
									gameId={game.id}
									name={game.name}
									votes={game.votes}
									showCount
									className='flex-1 [&>button]:w-full'
								/>
								<Button
									type='button'
									variant='outline'
									onClick={() => setShareOpen(true)}
									className='h-9 rounded-full px-3.5 text-xs'
								>
									拉票海报
								</Button>
							</div>
						</div>

						{/* Contest Conversion Card */}
						<div className='rounded-2xl border border-blue-200/80 bg-linear-to-br from-[#edf3ff] via-white to-[#f6f8ff] p-6'>
							<p className='text-xs font-semibold text-[#005bff]'>我的第一款游戏 · 第一季</p>
							<h3 className='mt-1.5 text-lg font-semibold text-zinc-950'>也想把你的脑洞放进游戏库？</h3>
							<p className='mt-2 text-xs leading-relaxed text-zinc-600'>
								用任意 AI 生成网页小游戏，交给 Sealos 一句话上线，过审即领 ¥20
								参赛算力补贴并冲刺现金大奖。
							</p>
							<div className='mt-4 flex flex-wrap gap-2'>
								<Button
									type='button'
									size='sm'
									className='h-9 rounded-full bg-[#005bff] px-4 text-xs font-semibold hover:bg-[#004ce0]'
									onClick={() => setJoinOpen(true)}
								>
									我也要做游戏
								</Button>
								{submitFormUrl ? (
									<Button
										asChild
										size='sm'
										variant='outline'
										className='h-9 rounded-full bg-white px-4 text-xs'
									>
										<a
											href={submitFormUrl}
											target='_blank'
											rel='noopener noreferrer'
										>
											直接填表参赛
										</a>
									</Button>
								) : (
									<Button
										disabled
										size='sm'
										variant='outline'
										className='h-9 rounded-full bg-white px-4 text-xs'
									>
										报名通道即将开启
									</Button>
								)}
							</div>
						</div>

						{/* Related Games */}
						<div className='rounded-2xl border border-zinc-200/90 bg-white p-6'>
							<div className='flex items-center justify-between'>
								<h3 className='text-base font-semibold text-zinc-950'>更多热门作品</h3>
								<Link
									href='/vibegame#plaza'
									className='text-xs font-medium text-[#005bff] hover:underline'
								>
									查看全部
								</Link>
							</div>
							<ul className='mt-4 space-y-3'>
								{relatedGames.map((item) => {
									const hasVideo = item.gallery.some((s) => s.type === 'video');
									return (
										<li key={item.id}>
											<Link
												href={`/vibegame/${item.id}`}
												className='group flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-zinc-50'
											>
												<div className='relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-zinc-900'>
													<Image
														src={item.coverUrl}
														width={320}
														height={180}
														unoptimized
														alt={item.name}
														className='size-full object-cover transition-transform duration-200 group-hover:scale-105'
													/>
													{hasVideo && (
														<span className='absolute right-1 bottom-1 rounded bg-black/75 p-0.5 text-white'>
															<Film className='size-2.5' />
														</span>
													)}
													<span className='absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/25'>
														<Play className='size-4 fill-white text-white opacity-0 transition-opacity group-hover:opacity-100' />
													</span>
												</div>
												<div className='min-w-0 flex-1'>
													<p className='truncate text-sm font-medium text-zinc-900 group-hover:text-[#005bff]'>
														{item.name}
													</p>
													<p className='mt-0.5 truncate text-xs text-zinc-500'>
														{item.category} · {item.votes} 票 · {item.playtests} 试玩
													</p>
												</div>
											</Link>
										</li>
									);
								})}
							</ul>
						</div>
					</aside>
				</section>
			</div>

			{/* Share Poster Dialog */}
			<SharePosterDialog
				open={shareOpen}
				onOpenChange={setShareOpen}
				game={game}
			/>

			{/* Join Contest Modal */}
			<Dialog
				open={joinOpen}
				onOpenChange={setJoinOpen}
			>
				<DialogContent className='max-h-[92dvh] overflow-y-auto p-6 sm:max-w-lg sm:p-8'>
					<DialogHeader>
						<DialogTitle className='text-2xl'>把你的第一款游戏发上 Sealos</DialogTitle>
						<DialogDescription className='leading-relaxed'>
							零代码也能参加。用任意 AI 工具生成网页小游戏，交给 Sealos Desktop
							一句话部署上线，填表过审即可获得 ¥20 算力补贴并参与人气榜与创意奖角逐。
						</DialogDescription>
					</DialogHeader>
					<ol className='mt-3 space-y-2.5 rounded-xl bg-zinc-50 p-4 text-sm text-zinc-700'>
						<li>
							<strong className='font-semibold text-[#005bff]'>01.</strong> 用 DeepSeek / Claude / Cursor
							/ TRAE 等 AI 生成网页小游戏
						</li>
						<li>
							<strong className='font-semibold text-[#005bff]'>02.</strong> 下载 Sealos Desktop
							一句话部署拿到公网 HTTPS 链接
						</li>
						<li>
							<strong className='font-semibold text-[#005bff]'>03.</strong>{' '}
							填写参赛报名表，过审即入驻试玩广场，转发好友拉票赢大奖
						</li>
					</ol>
					<div className='mt-4 flex flex-col items-center gap-3'>
						<DownloadButtons
							downloads={downloads}
							enabled={downloadsEnabled}
							align='center'
							trackLabelPrefix='vibegame_detail'
						/>
						{submitFormUrl ? (
							<Button
								asChild
								variant='outline'
								className='h-11 w-full rounded-full'
							>
								<a
									href={submitFormUrl}
									target='_blank'
									rel='noopener noreferrer'
								>
									已有公网链接？直接填表参赛
									<ExternalLink className='size-4' />
								</a>
							</Button>
						) : (
							<Button
								disabled
								variant='outline'
								className='h-11 w-full rounded-full'
							>
								报名通道即将开启
							</Button>
						)}
					</div>
				</DialogContent>
			</Dialog>
		</div>
	);
}
