'use client';

import React from 'react';
import { CheckIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { cn } from '@/libs/utils/styling';
import { ThumbsUpSvg } from '../../showcase/components/ShowcaseIcons';
import css from '../../showcase/components/VoteButton.module.css';
import { useVibeGameStore } from './VibeGameStoreProvider';

export type GameVoteButtonProps = {
	gameId: string;
	name: string;
	votes: number;
	showCount?: boolean;
	className?: string;
};

export function GameVoteButton({ gameId, name, votes, showCount = false, className }: GameVoteButtonProps) {
	const { games, votedIds, remainingVotes, votingClosed, vote, cancelVote } = useVibeGameStore();
	const currentVotes = games.find((game) => game.id === gameId)?.votes ?? votes;
	const voted = votedIds.includes(gameId);
	const voteUnavailable = remainingVotes === null;
	const limitReached = !voted && remainingVotes !== null && remainingVotes <= 0;
	const [celebrate, setCelebrate] = React.useState(false);
	const [pending, setPending] = React.useState(false);
	const [errorMsg, setErrorMsg] = React.useState('');
	const wasVoted = React.useRef(voted);

	React.useEffect(() => {
		if (voted && !wasVoted.current) {
			setCelebrate(true);
			const timer = window.setTimeout(() => setCelebrate(false), 750);
			wasVoted.current = voted;
			return () => window.clearTimeout(timer);
		}
		wasVoted.current = voted;
	}, [voted]);

	const handleClick = async () => {
		setErrorMsg('');
		setPending(true);
		try {
			const result = voted ? await cancelVote(gameId) : await vote(gameId);
			if (!result.ok && result.reason === 'daily_limit') setErrorMsg('今日 10 票已投完');
			if (!result.ok && result.reason === 'voting_closed') setErrorMsg('投票已结束');
		} finally {
			setPending(false);
		}
	};

	const label = votingClosed
		? '投票已结束'
		: voteUnavailable
			? '暂不可用'
			: voted
				? '已点赞'
				: limitReached
					? '今日已满'
					: pending
						? '处理中'
						: '点赞';

	return (
		<div className={cn(css['wrap'], className)}>
			<button
				type='button'
				className={css['vote']}
				disabled={votingClosed || voteUnavailable || limitReached || pending}
				aria-busy={pending}
				aria-pressed={voted}
				aria-label={
					voted
						? `取消为「${name}」点赞，当前 ${currentVotes} 票`
						: `为「${name}」点赞，当前 ${currentVotes} 票`
				}
				title={
					votingClosed
						? '投票已结束'
						: voteUnavailable
							? '投票状态暂时无法读取，请稍后重试'
							: voted
								? '点击取消点赞'
								: limitReached
									? '今日 10 票已用完'
									: '为这款游戏点赞'
				}
				onClick={handleClick}
			>
				{voted ? (
					<Icon
						src={CheckIcon}
						strokeWidth={2}
						className={css['icon']}
						aria-hidden='true'
					/>
				) : (
					<ThumbsUpSvg className={css['icon']} />
				)}
				<span>{label}</span>
				{showCount && <span className='tabular-nums opacity-90'>{currentVotes}</span>}
				{celebrate && (
					<span
						className={css['plus']}
						aria-hidden='true'
					>
						+1
					</span>
				)}
			</button>
			{errorMsg && <output className={css['error']}>{errorMsg}</output>}
		</div>
	);
}
