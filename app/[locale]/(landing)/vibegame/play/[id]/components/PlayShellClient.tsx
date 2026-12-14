'use client';

import {
	ArrowLeft,
	ChevronDown,
	ChevronUp,
	Dices,
	ExternalLink,
	Maximize2,
	Minimize2,
	RotateCw,
	Share2,
	Sparkles,
} from 'lucide-react';
import Image from 'next/image';
import React from 'react';
import { Button } from '@/libs/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/libs/components/ui/dialog';
import { Link, useRouter } from '@/libs/i18n/navigation';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';
import { buildVibegameSubmitUrl } from '@/libs/vibegame/links';
import type { RankedVibegameGame } from '@/libs/vibegame/types';
import { DownloadButtons } from '../../../../downloads/components/DownloadButtons';
import { GameVoteButton } from '../../../components/GameVoteButton';
import { SharePosterDialog } from '../../../components/SharePosterDialog';
import { useVibeGameStore } from '../../../components/VibeGameStoreProvider';
import { buildClientHash } from '../../../utils/client-hash';
import { shouldAccumulatePlaytest, shouldReportPlaytest } from '../../../utils/playtest-timer';
import { reportPlaytest } from '../../../utils/vibegame-api';

const emptySubscribe = () => () => {};

type PlayShellClientProps = {
	initialGame: RankedVibegameGame;
	related: RankedVibegameGame[];
	downloads: DesktopDownloads;
	downloadsEnabled: boolean;
	playtestToken: string | null;
};

export function PlayShellClient({
	initialGame,
	related,
	downloads,
	downloadsEnabled,
	playtestToken,
}: PlayShellClientProps) {
	const router = useRouter();
	const isClient = React.useSyncExternalStore(
		emptySubscribe,
		() => true,
		() => false,
	);
	const { games, applyPlaytest, refresh, submitFormUrl } = useVibeGameStore();
	const gameId = initialGame.id;
	const game = games.find((item) => item.id === gameId) ?? initialGame;
	const playSubmitUrl = React.useMemo(() => buildVibegameSubmitUrl(submitFormUrl, gameId), [gameId, submitFormUrl]);

	const [barCollapsed, setBarCollapsed] = React.useState(false);
	const [isFullscreen, setIsFullscreen] = React.useState(false);
	const [loadedKey, setLoadedKey] = React.useState('');
	const [slowKey, setSlowKey] = React.useState('');
	const [reloadKey, setReloadKey] = React.useState(0);
	const [shareOpen, setShareOpen] = React.useState(false);
	const [joinOpen, setJoinOpen] = React.useState(false);
	const [activeSeconds, setActiveSeconds] = React.useState(0);
	const [timerGameId, setTimerGameId] = React.useState(gameId);
	const [playtestCounted, setPlaytestCounted] = React.useState(false);
	const [playtestError, setPlaytestError] = React.useState('');

	const stageWrapperRef = React.useRef<HTMLDivElement>(null);
	const iframeRef = React.useRef<HTMLIFrameElement>(null);
	const interactedRef = React.useRef(false);
	const reportedRef = React.useRef(false);
	const reportingRef = React.useRef(false);
	const reportFailedRef = React.useRef(false);
	const reportAttemptRef = React.useRef(0);

	const stageKey = `${gameId}-${reloadKey}`;
	const frameLoaded = loadedKey === stageKey;
	const slowLoadHint = slowKey === stageKey;

	// Lock underlying page scrolling while in true fullscreen play mode
	React.useEffect(() => {
		const prevOverflow = document.documentElement.style.overflow;
		document.documentElement.style.overflow = 'hidden';
		return () => {
			document.documentElement.style.overflow = prevOverflow;
		};
	}, []);

	// Track slow load hint per stage mount
	React.useEffect(() => {
		const timer = window.setTimeout(() => setSlowKey(stageKey), 12_000);
		return () => window.clearTimeout(timer);
	}, [stageKey]);

	// Track native browser fullscreen changes
	React.useEffect(() => {
		const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
		document.addEventListener('fullscreenchange', onFsChange);
		return () => document.removeEventListener('fullscreenchange', onFsChange);
	}, []);

	// Foreground active play timer; the server remains authoritative for deduplication.
	React.useEffect(() => {
		if (!gameId) return;
		interactedRef.current = false;
		setTimerGameId(gameId);
		setActiveSeconds(0);
		setPlaytestCounted(false);
		setPlaytestError('');
		reportedRef.current = false;
		reportingRef.current = false;
		reportFailedRef.current = false;
		reportAttemptRef.current += 1;
	}, [gameId]);

	React.useEffect(() => {
		if (!gameId) return;
		const markInteracted = () => {
			interactedRef.current = true;
		};
		const onWindowBlur = () => {
			if (document.activeElement === iframeRef.current) interactedRef.current = true;
		};
		window.addEventListener('pointerdown', markInteracted, { passive: true });
		window.addEventListener('keydown', markInteracted, { passive: true });
		window.addEventListener('blur', onWindowBlur);
		const timer = window.setInterval(() => {
			const accumulate = shouldAccumulatePlaytest({
				frameLoaded,
				visibilityState: document.visibilityState,
				windowFocused: document.hasFocus(),
				activeElementIsIframe: document.activeElement === iframeRef.current,
				interacted: interactedRef.current,
				reported: reportedRef.current || reportingRef.current || reportFailedRef.current,
			});
			if (accumulate) setActiveSeconds((sec) => sec + 1);
		}, 1000);
		return () => {
			window.clearInterval(timer);
			window.removeEventListener('pointerdown', markInteracted);
			window.removeEventListener('keydown', markInteracted);
			window.removeEventListener('blur', onWindowBlur);
		};
	}, [frameLoaded, gameId]);

	React.useEffect(() => {
		if (reportingRef.current || reportFailedRef.current) return;
		if (!playtestToken) {
			reportFailedRef.current = true;
			setPlaytestError('试玩统计暂不可用，请稍后刷新');
			return;
		}
		if (
			!shouldReportPlaytest({
				gameId,
				timerGameId,
				activeSeconds,
				reported: reportedRef.current,
				reporting: reportingRef.current,
			})
		)
			return;
		if (!playtestToken) {
			reportFailedRef.current = true;
			setPlaytestError('试玩统计暂不可用，请稍后刷新');
			return;
		}
		const attempt = ++reportAttemptRef.current;
		reportingRef.current = true;
		void (async () => {
			try {
				const clientHash = await buildClientHash();
				const result = await reportPlaytest({ gameId, clientHash, playtestToken });
				if (attempt !== reportAttemptRef.current) return;
				reportedRef.current = true;
				applyPlaytest(result);
				setPlaytestCounted(true);
				setPlaytestError('');
				void refresh();
			} catch (error) {
				console.error('[vibegame] playtest report failed', error);
				if (attempt === reportAttemptRef.current) {
					reportedRef.current = false;
					reportFailedRef.current = true;
					setPlaytestError('试玩统计失败，请刷新后重试');
				}
			} finally {
				if (attempt === reportAttemptRef.current) reportingRef.current = false;
			}
		})();
	}, [activeSeconds, applyPlaytest, gameId, playtestToken, refresh, timerGameId]);

	if (!game) return null;

	const toggleFullscreen = async () => {
		if (!stageWrapperRef.current?.requestFullscreen) return;
		if (document.fullscreenElement) {
			await document.exitFullscreen();
		} else {
			await stageWrapperRef.current.requestFullscreen();
		}
	};

	const playNextRandom = () => {
		const pick = related[Math.floor(Math.random() * related.length)];
		if (pick) router.push(`/vibegame/play/${pick.id}`);
	};

	const reloadGame = () => {
		reportAttemptRef.current += 1;
		interactedRef.current = false;
		reportedRef.current = false;
		reportingRef.current = false;
		reportFailedRef.current = false;
		setActiveSeconds(0);
		setTimerGameId(gameId);
		setPlaytestCounted(false);
		setPlaytestError('');
		setLoadedKey('');
		setSlowKey('');
		setReloadKey((k) => k + 1);
	};

	return (
		<div
			ref={stageWrapperRef}
			className='fixed inset-0 z-50 flex h-dvh w-screen flex-col overflow-hidden bg-[#0c1018] text-white'
		>
			{/* Slim Collapsible Dark Cinema Control Strip (hides site navbar completely) */}
			{!barCollapsed ? (
				<header className='z-20 flex h-12 shrink-0 flex-nowrap items-center justify-between gap-2 border-b border-white/10 bg-[#101520]/96 px-3 backdrop-blur-md sm:h-13 sm:px-5'>
					<div className='flex min-w-0 flex-1 items-center gap-2 sm:gap-3'>
						<Link
							href={`/vibegame/${game.id}`}
							className='inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/6 px-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-[#3b82f6] hover:bg-white/12 hover:text-white sm:px-3'
						>
							<ArrowLeft className='size-3.5' />
							<span className='hidden sm:inline'>返回详情</span>
						</Link>
						<div className='min-w-0'>
							<div className='flex items-center gap-2'>
								<h1 className='truncate text-sm font-semibold text-white'>{game.name}</h1>
								<span className='hidden rounded-full bg-[#005bff]/25 px-2 py-0.5 text-[11px] font-medium text-sky-300 sm:inline-block'>
									NO.{game.popularityRank}
								</span>
								{game.awardBadge && (
									<span className='hidden items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-medium text-amber-300 lg:inline-flex'>
										<Sparkles className='size-3' />
										{game.awardBadge}
									</span>
								)}
							</div>
							<p className='hidden truncate text-[11px] text-zinc-400 sm:block'>
								@{game.author}
								{playtestCounted ? (
									<span className='ml-2 font-medium text-emerald-400'>· 已计入有效试玩</span>
								) : playtestError ? (
									<span className='ml-2 font-medium text-amber-300'>· {playtestError}</span>
								) : activeSeconds > 0 ? (
									<span className='ml-2 tabular-nums'>· 试玩计时 {activeSeconds}s</span>
								) : null}
							</p>
						</div>
					</div>

					<div className='flex shrink-0 items-center gap-1.5 sm:gap-2'>
						<div className='hidden items-center gap-2 md:flex'>
							<GameVoteButton
								gameId={game.id}
								name={game.name}
								votes={game.votes}
								showCount
							/>
							<button
								type='button'
								onClick={() => setShareOpen(true)}
								className='inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/6 px-3 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/14 hover:text-white'
							>
								<Share2 className='size-3.5' />
								分享
							</button>
							<button
								type='button'
								onClick={playNextRandom}
								className='inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/6 px-3 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/14 hover:text-white'
							>
								<Dices className='size-3.5' />
								换一款
							</button>
							<button
								type='button'
								onClick={() => setJoinOpen(true)}
								className='inline-flex h-8 items-center rounded-full bg-[#005bff] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1a6cff]'
							>
								我也要做游戏
							</button>
						</div>

						<div className='flex items-center gap-0.5 sm:gap-1 md:border-l md:border-white/12 md:pl-2'>
							<button
								type='button'
								onClick={reloadGame}
								title='重新加载游戏'
								aria-label='重新加载游戏'
								className='inline-flex size-8 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-white/10 hover:text-white'
							>
								<RotateCw className='size-4' />
							</button>
							<button
								type='button'
								onClick={toggleFullscreen}
								title={isFullscreen ? '退出显示器全屏' : '显示器全屏游玩'}
								aria-label={isFullscreen ? '退出显示器全屏' : '显示器全屏游玩'}
								className='inline-flex size-8 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-white/10 hover:text-white'
							>
								{isFullscreen ? <Minimize2 className='size-4' /> : <Maximize2 className='size-4' />}
							</button>
							<a
								href={game.url}
								target='_blank'
								rel='noopener noreferrer'
								title='新窗口打开游戏原页'
								aria-label='新窗口打开游戏原页'
								className='inline-flex size-8 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-white/10 hover:text-white'
							>
								<ExternalLink className='size-4' />
							</a>
							<button
								type='button'
								onClick={() => setBarCollapsed(true)}
								title='隐藏顶栏 100% 满屏游玩'
								aria-label='隐藏顶栏 100% 满屏游玩'
								className='inline-flex size-8 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-white/10 hover:text-white'
							>
								<ChevronUp className='size-4' />
							</button>
						</div>
					</div>
				</header>
			) : (
				/* Ultra-Minimal Corner Pill when Top Bar is Hidden (100% edge-to-edge canvas) */
				<div className='fixed top-3 right-3 z-30 flex items-center gap-1.5 rounded-full border border-white/15 bg-zinc-950/80 p-1.5 text-white shadow-lg backdrop-blur-md transition-opacity hover:opacity-100'>
					<Link
						href={`/vibegame/${game.id}`}
						aria-label='返回游戏详情'
						title='返回游戏详情'
						className='inline-flex size-8 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20'
					>
						<ArrowLeft className='size-4' />
					</Link>
					<GameVoteButton
						gameId={game.id}
						name={game.name}
						votes={game.votes}
						showCount
					/>
					<button
						type='button'
						onClick={() => setShareOpen(true)}
						aria-label='分享游戏'
						title='分享游戏'
						className='inline-flex size-8 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20'
					>
						<Share2 className='size-4' />
					</button>
					<button
						type='button'
						onClick={() => setBarCollapsed(false)}
						title='展开顶部控制栏'
						aria-label='展开顶部控制栏'
						className='inline-flex h-8 items-center gap-1 rounded-full bg-white/10 px-2.5 text-xs font-medium text-white transition-colors hover:bg-white/20'
					>
						<ChevronDown className='size-3.5' />
						展开
					</button>
				</div>
			)}

			{/* 100% Fullscreen Sandboxed Game Stage */}
			<div className='relative flex-1 overflow-hidden bg-[#0c1018]'>
				{!frameLoaded && (
					<div className='absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-[#0c1018] px-6 text-center'>
						<div className='relative h-32 w-56 overflow-hidden rounded-xl border border-white/10 shadow-2xl'>
							<Image
								src={game.coverUrl}
								width={640}
								height={360}
								unoptimized
								alt={game.name}
								className='size-full object-cover opacity-85'
							/>
						</div>
						<div className='flex items-center gap-2.5 text-sm text-zinc-200'>
							<span className='size-4 animate-spin rounded-full border-2 border-white/30 border-t-[#38bdf8]' />
							<span>正在载入《{game.name}》…</span>
						</div>
						{slowLoadHint && (
							<div className='mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-400'>
								<span>若等待较久或无法加载，可尝试刷新或直接打开原页：</span>
								<button
									type='button'
									onClick={reloadGame}
									className='rounded-full border border-white/20 px-3 py-1 text-white hover:bg-white/10'
								>
									重新加载
								</button>
								<a
									href={game.url}
									target='_blank'
									rel='noopener noreferrer'
									className='rounded-full bg-[#005bff] px-3 py-1 text-white'
								>
									新窗口打开
								</a>
							</div>
						)}
					</div>
				)}

				{isClient && (
					<iframe
						key={stageKey}
						ref={iframeRef}
						src={game.url}
						title={game.name}
						sandbox='allow-scripts allow-same-origin allow-pointer-lock allow-forms'
						allow='fullscreen; gamepad; autoplay'
						referrerPolicy='no-referrer'
						loading='eager'
						onLoad={() => setLoadedKey(stageKey)}
						className='size-full border-0 bg-[#0c1018]'
					/>
				)}
			</div>

			{/* Mobile Bottom Action Bar (hidden when collapsed for 100% pure touch gameplay) */}
			{!barCollapsed && (
				<div className='z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-[#101520]/96 px-3 backdrop-blur-md md:hidden'>
					<GameVoteButton
						gameId={game.id}
						name={game.name}
						votes={game.votes}
						showCount
					/>
					<div className='flex items-center gap-1.5'>
						<button
							type='button'
							onClick={() => setShareOpen(true)}
							className='inline-flex h-9 items-center gap-1 rounded-full border border-white/15 bg-white/8 px-3 text-xs font-medium text-white'
						>
							<Share2 className='size-3.5' />
							分享
						</button>
						<button
							type='button'
							onClick={() => setJoinOpen(true)}
							className='inline-flex h-9 items-center rounded-full bg-[#005bff] px-3.5 text-xs font-semibold text-white'
						>
							参赛
						</button>
						<button
							type='button'
							onClick={playNextRandom}
							aria-label='随机玩下一款'
							className='inline-flex size-9 items-center justify-center rounded-full border border-white/15 bg-white/8 text-zinc-200'
						>
							<Dices className='size-4' />
						</button>
					</div>
				</div>
			)}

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
							trackLabelPrefix='vibegame_play'
						/>
						{playSubmitUrl ? (
							<Button
								asChild
								variant='outline'
								className='h-11 w-full rounded-full'
							>
								<a
									href={playSubmitUrl}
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
