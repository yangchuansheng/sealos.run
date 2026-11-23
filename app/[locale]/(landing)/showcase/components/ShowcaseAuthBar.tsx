'use client';

import type { VoteSnapshot } from '@/libs/showcase/ranking';
import css from './ShowcaseAuthBar.module.css';

type ShowcaseAuthBarProps = {
	snapshot: VoteSnapshot | null;
	authError: string | null;
	loggingOut: boolean;
	onLogin: () => void;
	onLogout: () => void;
	onDismissAuthError: () => void;
};

export function ShowcaseAuthBar({
	snapshot,
	authError,
	loggingOut,
	onLogin,
	onLogout,
	onDismissAuthError,
}: ShowcaseAuthBarProps) {
	if (!snapshot || snapshot.account === 'unavailable') return null;
	const signedIn = snapshot.account === 'ready' || snapshot.account === 'spent';
	return (
		<div className={css['bar']}>
			{authError && (
				<p
					className={css['alert']}
					role='alert'
				>
					<span>{authError}</span>
					<button
						type='button'
						className={css['dismiss']}
						onClick={onDismissAuthError}
					>
						关闭
					</button>
				</p>
			)}
			{signedIn ? (
				<div className={css['status']}>
					<span className={css['name']}>{snapshot.voterName || 'Sealos 账号'}</span>
					<span className={css['quota']}>
						{snapshot.account === 'ready' ? '今日还可投 1 票' : '今日已投票'}
					</span>
					<button
						type='button'
						className={css['logout']}
						disabled={loggingOut}
						onClick={onLogout}
					>
						{loggingOut ? '正在退出…' : '退出'}
					</button>
				</div>
			) : (
				<button
					type='button'
					className={css['login']}
					onClick={onLogin}
				>
					登录 Sealos 账号
				</button>
			)}
		</div>
	);
}
