'use client';

import { ArrowUpRightIcon } from '@/assets/icons';
import { Button } from '@/libs/components/ui/button';
import { Icon } from '@/libs/components/ui/icon';
import type { Standing } from '@/libs/showcase/board';
import type { VoteSnapshot } from '@/libs/showcase/ranking';
import type { PhoneLoginConfig } from '../../components/ShowcaseLoginDialog';
import { ShowcaseLoginDialog } from '../../components/ShowcaseLoginDialog';
import { useVotes } from '../../utils/useVotes';

function describeStanding({ rank, lead, toLeader, toPodium }: Standing): string {
	if (toPodium !== null) {
		return `再得 ${toPodium} 票进入前三`;
	}
	if (rank === 1) {
		return lead ? `目前排名第一，领先第 2 名 ${lead} 票` : '目前排名第一';
	}
	return toLeader === null ? '' : `已进入前三，距第一名还差 ${toLeader} 票`;
}

type ProjectVotePanelProps = {
	projectId: string;
	author: string;
	role: string;
	socialLinks?: string[];
	/** Rank and votes as the server last saw them. */
	standing: Standing | null;
	/** The account's daily voting allowance. */
	voting: VoteSnapshot | null;
	votingDisabled: boolean;
	/** Null when the domestic phone login is not configured. */
	phoneLogin: PhoneLoginConfig | null;
};

export function ProjectVotePanel({
	projectId,
	author,
	role,
	socialLinks,
	standing,
	voting,
	votingDisabled,
	phoneLogin,
}: ProjectVotePanelProps) {
	const {
		snapshot,
		pendingId,
		failures,
		vote,
		cancelVote,
		logout,
		loggingOut,
		loginPrompt,
		confirmLogin,
		dismissLogin,
		completeLogin,
	} = useVotes(voting);

	const votes = snapshot?.counts[projectId] ?? standing?.votes;
	const spent = snapshot?.account === 'spent';
	const voted = spent && snapshot.votedProjectId === projectId;
	const unavailable = !snapshot || snapshot.account === 'unavailable';
	const failure = failures[projectId];

	return (
		<aside className='bg-card rounded-2xl border p-6'>
			<div className='mb-6 hidden border-b pb-6 lg:block'>
				<p className='font-medium break-words'>@{author}</p>
				{role && <p className='text-muted-foreground mt-1 text-sm'>{role}</p>}
			</div>
			{votingDisabled ? (
				<p className='text-muted-foreground text-sm'>投票功能暂未开放</p>
			) : (
				<>
					{standing && (
						<>
							<div className='flex items-baseline justify-between gap-4'>
								<p>
									<span className='text-5xl font-semibold tabular-nums'>{votes}</span>
									<span className='text-muted-foreground ml-2'>票</span>
								</p>
								{standing.rank !== null && (
									<span className='text-muted-foreground text-sm'>NO.{standing.rank}</span>
								)}
							</div>
							<p className='text-muted-foreground mt-3 text-sm'>{describeStanding(standing)}</p>
						</>
					)}
					<Button
						className='mt-6 h-11 w-full first:mt-0 disabled:opacity-100'
						variant={spent || unavailable || failure?.blocked ? 'secondary' : 'default'}
						disabled={unavailable || (spent && !voted) || pendingId !== null || failure?.blocked}
						onClick={voted ? () => cancelVote(projectId) : () => vote(projectId)}
					>
						{unavailable
							? '投票功能暂未开放'
							: voted
								? '取消投票'
								: spent
									? '今天的票已投给其他作品'
									: snapshot.account === 'anonymous'
										? '登录后投票'
										: '为它投票'}
					</Button>
					{snapshot && (
						<p className='text-muted-foreground mt-2 text-sm'>
							每个账号每天一票，可取消改投；北京时间 0 点更新。
						</p>
					)}
					{snapshot && failure && (
						<output className='text-destructive mt-2 block text-sm'>{failure.message}</output>
					)}
					{(snapshot?.account === 'ready' || snapshot?.account === 'spent') && (
						<p className='text-muted-foreground mt-2 text-sm'>
							<span
								data-clarity-mask='true'
								className='text-foreground font-medium'
							>
								{snapshot.voterName || 'Sealos 账号'}
							</span>
							<span className='mx-1.5'>·</span>
							<button
								type='button'
								className='hover:text-foreground underline-offset-4 hover:underline disabled:cursor-progress'
								disabled={loggingOut}
								onClick={logout}
							>
								{loggingOut ? '正在退出…' : '退出'}
							</button>
						</p>
					)}
				</>
			)}

			{socialLinks && socialLinks.length > 0 && (
				<div className='mt-6 border-t pt-6'>
					<p className='font-medium'>创作者分享</p>
					<ul className='mt-2'>
						{socialLinks.map((url, index) => (
							<li key={url}>
								<a
									href={url}
									target='_blank'
									rel='noopener noreferrer'
									className='text-muted-foreground hover:text-brand inline-flex min-h-11 max-w-full items-center gap-2 text-sm underline underline-offset-4 transition-colors'
								>
									<span className='break-all'>
										{new URL(url).hostname}
										{socialLinks.length > 1 ? ` ${index + 1}` : ''}
									</span>
									<Icon
										src={ArrowUpRightIcon}
										className='size-4 shrink-0'
										alt=''
									/>
								</a>
							</li>
						))}
					</ul>
				</div>
			)}
			<ShowcaseLoginDialog
				open={loginPrompt}
				onLogin={confirmLogin}
				onDismiss={dismissLogin}
				onSuccess={completeLogin}
				phoneLogin={phoneLogin}
			/>
		</aside>
	);
}
