'use client';

import React from 'react';
import { Button } from '@/libs/components/ui/button';
import { useRouter } from '@/libs/i18n/navigation';
import type { BoardPage } from '@/libs/showcase/board';
import type { ShowcaseProject } from '@/libs/showcase/project';
import type { VoteSnapshot } from '@/libs/showcase/ranking';
import { cn } from '@/libs/utils/styling';
import { Pagination } from '../components/Pagination';
import { PodiumBackdrop } from '../components/PodiumBackdrop';
import { ProjectCard } from '../components/ProjectCard';
import { ProjectRow } from '../components/ProjectRow';
import type { PhoneLoginConfig } from '../components/ShowcaseLoginDialog';
import { ShowcaseLoginDialog } from '../components/ShowcaseLoginDialog';
import { ShowcaseSearch } from '../components/ShowcaseSearch';
import { useVotes } from '../utils/useVotes';
import css from './ShowcaseSection.module.css';

type ShowcaseSectionProps = {
	/** Null when the published catalog is unavailable. */
	board: BoardPage<ShowcaseProject> | null;
	/** The account's voting allowance and live counts. */
	voting: VoteSnapshot | null;
	query: string;
	/** Null when the domestic phone login is not configured. */
	phoneLogin: PhoneLoginConfig | null;
};

export function ShowcaseSection({ board, voting, query, phoneLogin }: ShowcaseSectionProps) {
	const shown = board ? [...board.podium, ...board.rows] : [];
	const listedIds = React.useMemo(
		() => (board ? [...board.podium, ...board.rows].map((project) => project.id) : undefined),
		[board],
	);
	const {
		snapshot,
		pendingId,
		failures,
		vote,
		cancelVote,
		loginPrompt,
		confirmLogin,
		dismissLogin,
		completeLogin,
		highlightId,
	} = useVotes(voting, listedIds);
	const page = board?.page ?? 1;
	const router = useRouter();
	const listRef = React.useRef<HTMLElement>(null);
	const podiumRef = React.useRef<HTMLOListElement>(null);
	const [podiumRevealed, setPodiumRevealed] = React.useState(false);
	const listKey = JSON.stringify([page, query]);
	const shownList = React.useRef(listKey);

	React.useEffect(() => {
		if (shownList.current === listKey) return;
		shownList.current = listKey;
		const list = listRef.current;
		if (!list) return;
		window.scrollTo({
			top: window.scrollY + list.getBoundingClientRect().top - 88,
			behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
		});
	}, [listKey]);

	// A returning visitor's vote intent names one work on this page; the id is validated
	// (alphanumeric) before it may become a selector. The rAF loop rides out hydration and
	// pagination timing so the smooth scroll starts once the card is actually in the DOM.
	React.useEffect(() => {
		if (!highlightId) return;
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let frame = 0;
		const startedAt = performance.now();
		const seek = () => {
			const target = document.querySelector(`[data-project-id="${highlightId}"]`);
			if (target) {
				target.scrollIntoView({ block: 'center', behavior: reduced ? 'instant' : 'smooth' });
				return;
			}
			if (performance.now() - startedAt < 2000) frame = requestAnimationFrame(seek);
		};
		frame = requestAnimationFrame(seek);
		return () => cancelAnimationFrame(frame);
	}, [highlightId]);

	const topThree = board?.podium ?? [];
	const rows = board?.rows ?? [];
	const featuredMatches = board?.featuredMatches ?? 0;
	const isEmpty = shown.length === 0 && !query;
	const votingOpen = snapshot !== null && snapshot.account !== 'unavailable';
	const voteProps = (id: string) => ({
		votes: snapshot ? (snapshot.counts[id] ?? 0) : null,
		voted: snapshot?.account === 'spent' && snapshot.votedProjectId === id,
		spent: snapshot?.account === 'spent',
		authUnavailable: snapshot?.account === 'unavailable',
		busy: pendingId !== null,
		failure: failures[id],
		onVote: () => vote(id),
		onCancel: () => cancelVote(id),
	});

	React.useEffect(() => {
		if (topThree.length === 0) return;
		const podium = podiumRef.current;
		if (!podium) return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			setPodiumRevealed(true);
			return;
		}
		const observer = new IntersectionObserver(
			(entries) => {
				if (!entries.some((entry) => entry.isIntersecting)) return;
				setPodiumRevealed(true);
				observer.disconnect();
			},
			{ threshold: 0.05 },
		);
		observer.observe(podium);
		return () => observer.disconnect();
	}, [topThree.length]);

	return (
		<section
			className={css['section']}
			id='showcase'
		>
			<div className={cn(css['podiumBand'], topThree.length === 0 && css['podiumBandEmpty'])}>
				<PodiumBackdrop />
				<div className={css['container']}>
					<div className={css['heading']}>
						<h2>造物主作品馆</h2>
					</div>
					{topThree.length > 0 && (
						<ol
							ref={podiumRef}
							className={css['podium']}
							data-revealed={podiumRevealed || undefined}
							aria-label='投票前三名'
						>
							{topThree.map((project) => (
								<ProjectCard
									key={project.id}
									project={project}
									rank={project.rank}
									vote={voteProps(project.id)}
								/>
							))}
						</ol>
					)}
				</div>
			</div>
			<div className={css['listBand']}>
				<div className={css['container']}>
					{board && (
						<>
							<ShowcaseSearch
								query={query}
								votingOpen={votingOpen}
							/>
							<section
								hidden={!query && rows.length === 0 && topThree.length > 0}
								ref={listRef}
								className={css['table']}
								aria-label='更多作品'
							>
								<output className='sr-only'>
									找到 {board?.matchCount ?? 0} 个其他作品，上方前三名中有 {featuredMatches}{' '}
									个匹配作品。
								</output>
								{rows.length > 0 ? (
									<ol className={css['list']}>
										{rows.map((project) => (
											<ProjectRow
												key={project.id}
												project={project}
												position={project.rank}
												vote={voteProps(project.id)}
											/>
										))}
									</ol>
								) : (
									<div className={css['empty']}>
										<strong>
											{isEmpty
												? '作品即将上架'
												: featuredMatches
													? '匹配作品已在前三名展示'
													: '暂无匹配作品'}
										</strong>
										<p>
											{isEmpty
												? '第一批作品正在审核，很快就能在这里看到。'
												: featuredMatches
													? '可在上方作品卡片中查看详情。'
													: '试试其他作品名或作者名。'}
										</p>
										{query && (
											<Button
												variant='outline'
												onClick={() => {
													router.push('/showcase', { scroll: false });
													document
														.getElementById('showcase-search')
														?.focus({ preventScroll: true });
												}}
											>
												清除搜索
											</Button>
										)}
									</div>
								)}
							</section>
						</>
					)}
					{board && board.pageCount > 1 && (
						<Pagination
							page={board.page}
							pageCount={board.pageCount}
							query={query}
						/>
					)}
				</div>
			</div>
			<ShowcaseLoginDialog
				open={loginPrompt}
				onLogin={confirmLogin}
				onDismiss={dismissLogin}
				onSuccess={completeLogin}
				phoneLogin={phoneLogin}
			/>
		</section>
	);
}
