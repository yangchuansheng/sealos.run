import React from 'react';
import { CheckIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { cn } from '@/libs/utils/styling';
import type { VoteFailure } from '../utils/useVotes';
import { ThumbsUpSvg } from './ShowcaseIcons';
import css from './VoteButton.module.css';

export type VoteButtonProps = {
	name: string;
	/** Null while votes are unavailable: the button is shown disabled without a count. */
	votes: number | null;
	voted: boolean;
	spent: boolean;
	authUnavailable: boolean;
	busy: boolean;
	failure: VoteFailure | undefined;
	onVote: () => void;
	/** Present only while this button's vote is the account's cast vote: clicking takes it back. */
	onCancel?: () => void;
	className?: string;
};

export function VoteButton({
	name,
	votes,
	voted,
	spent,
	authUnavailable,
	busy,
	failure,
	onVote,
	onCancel,
	className,
}: VoteButtonProps) {
	const [celebrate, setCelebrate] = React.useState(false);
	const wasVoted = React.useRef(voted);
	React.useEffect(() => {
		if (voted && !wasVoted.current) setCelebrate(true);
		wasVoted.current = voted;
	}, [voted]);

	const unavailable = votes === null;
	const closed = unavailable || authUnavailable;
	const label = voted ? '已点赞' : spent ? '今日已投' : closed ? '暂未开放' : '点赞';
	return (
		<div className={cn(css['wrap'], className)}>
			<button
				type='button'
				className={css['vote']}
				disabled={closed || (spent && !voted) || busy || failure?.blocked}
				data-busy={busy || undefined}
				aria-pressed={closed || failure?.blocked ? undefined : voted}
				aria-label={
					unavailable
						? undefined
						: voted
							? `取消为「${name}」点赞，当前 ${votes} 票`
							: `为「${name}」点赞，当前 ${votes} 票`
				}
				title={
					closed ? '投票功能暂未开放' : spent && !voted ? '今天的票已投给其他作品，可在那里取消' : undefined
				}
				onClick={voted ? onCancel : onVote}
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
				{label}
				{celebrate && (
					<span
						className={css['plus']}
						aria-hidden='true'
					>
						+1
					</span>
				)}
			</button>
			{!unavailable && failure && <output className={css['error']}>{failure.message}</output>}
		</div>
	);
}
