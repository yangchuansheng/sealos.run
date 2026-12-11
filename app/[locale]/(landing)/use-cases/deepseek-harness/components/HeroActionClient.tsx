'use client';

import { useSearchParams } from 'next/navigation';
import React from 'react';
import { CheckIcon, FlatArrowRightIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { cn } from '@/libs/utils/styling';
import { renderHighlightedPriceText } from '../../_shared/highlight-price-text';
import { copyToClipboard } from '../utils/clipboard';
import { buildInviteHandoffHref, buildShareCopyPayload, parseValidInviteCode } from '../utils/invite';
import { CopyIcon } from './CopyIcon';

const DEEPSEEK_HARNESS_DOWNLOADS_HREF = '/downloads?from=/use-cases/deepseek-harness';

function RewardIcon() {
	return (
		<svg
			aria-hidden='true'
			viewBox='0 0 16 16'
			width='14'
			height='14'
			fill='none'
			stroke='currentColor'
			strokeWidth='1.5'
			strokeLinecap='round'
			strokeLinejoin='round'
		>
			<rect
				x='2'
				y='5.5'
				width='12'
				height='3'
				rx='0.75'
			/>
			<path d='M3.25 8.5V13a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1V8.5' />
			<path d='M8 5.5V14' />
			<path d='M8 5.5H5.5a1.5 1.5 0 1 1 0-3C7.25 2.5 8 5.5 8 5.5Z' />
			<path d='M8 5.5h2.5a1.5 1.5 0 1 0 0-3C8.75 2.5 8 5.5 8 5.5Z' />
		</svg>
	);
}

type CopyStatus = 'idle' | 'copied' | 'failed';

export interface HeroActionClientProps {
	inviteHandoffHref: string | null;
	shareCopyPayload: string;
	rewardLine: string;
	inviteRewardLine?: string;
}

function HeroActionView({
	activeInviteHref,
	activeShareCopyPayload,
	activeRewardLine,
}: {
	activeInviteHref: string | null;
	activeShareCopyPayload: string;
	activeRewardLine: string;
}) {
	const [copyStatus, setCopyStatus] = React.useState<CopyStatus>('idle');
	const copySeqRef = React.useRef(0);
	const resetTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	React.useEffect(() => () => clearTimeout(resetTimer.current), []);

	const handleCopy = async () => {
		const seq = ++copySeqRef.current;
		const ok = await copyToClipboard(activeShareCopyPayload);
		if (seq !== copySeqRef.current) return;

		clearTimeout(resetTimer.current);
		if (!ok) {
			setCopyStatus('failed');
			resetTimer.current = setTimeout(() => setCopyStatus('idle'), 3500);
			return;
		}

		setCopyStatus('copied');
		resetTimer.current = setTimeout(() => setCopyStatus('idle'), 2400);
	};

	const copyLabel =
		copyStatus === 'failed'
			? '复制失败，请手动复制地址栏链接'
			: activeInviteHref
				? copyStatus === 'copied'
					? '已复制邀请链接'
					: '复制邀请链接'
				: copyStatus === 'copied'
					? '已复制本页链接'
					: '复制本页链接';

	return (
		<div className='flex flex-col items-center'>
			<div className='flex flex-wrap items-center justify-center gap-3'>
				<Link
					href={activeInviteHref ?? DEEPSEEK_HARNESS_DOWNLOADS_HREF}
					data-track='cta_click'
					data-track-label='dafeiyu_hero_download'
					className='group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#171717] px-7 text-base font-medium text-white transition-colors hover:bg-black active:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
				>
					<span>{activeInviteHref ? '领取邀请礼并下载' : '下载 Sealos'}</span>
					<Icon
						src={FlatArrowRightIcon}
						className='size-4 shrink-0 transition-transform group-hover:translate-x-0.5'
						aria-hidden
					/>
				</Link>

				<button
					type='button'
					onClick={handleCopy}
					aria-label={
						copyStatus === 'copied'
							? '已复制到剪贴板'
							: copyStatus === 'failed'
								? '复制失败，请手动复制浏览器地址栏链接'
								: '复制本页链接，到电脑上打开'
					}
					className={cn(
						'inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full border px-5 text-sm font-medium shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]',
						copyStatus === 'failed'
							? 'border-amber-300 bg-amber-50 text-amber-800'
							: 'border-zinc-300/90 bg-white text-zinc-700 hover:border-zinc-400 hover:text-zinc-950',
					)}
				>
					{copyStatus === 'copied' ? (
						<Icon
							src={CheckIcon}
							className='size-3.5 text-emerald-600'
							aria-hidden
						/>
					) : (
						<CopyIcon className='size-3.5 text-zinc-400' />
					)}
					<span aria-live='polite'>{copyLabel}</span>
				</button>
			</div>

			<div className='mt-3 flex flex-wrap items-center justify-center gap-2.5'>
				<p className='inline-flex items-center gap-1.5 rounded-full border border-[#005bff]/18 bg-white/90 px-3.5 py-1 text-[13px] leading-5 text-[#404040] shadow-[0_1px_2px_rgba(0,91,255,0.06)] backdrop-blur-xs'>
					<span className='text-[#005bff]'>
						<RewardIcon />
					</span>
					<span>{renderHighlightedPriceText(activeRewardLine)}</span>
				</p>
			</div>
		</div>
	);
}

function HeroActionWithSearchParams({
	inviteHandoffHref,
	shareCopyPayload,
	rewardLine,
	inviteRewardLine,
}: HeroActionClientProps) {
	const searchParams = useSearchParams();
	const clientInviteCode = parseValidInviteCode(searchParams?.get('invite') ?? undefined);
	const activeInviteHref = clientInviteCode ? buildInviteHandoffHref(clientInviteCode) : inviteHandoffHref;
	const activeShareCopyPayload = clientInviteCode ? buildShareCopyPayload(clientInviteCode) : shareCopyPayload;
	const activeRewardLine = activeInviteHref && inviteRewardLine ? inviteRewardLine : rewardLine;

	return (
		<HeroActionView
			activeInviteHref={activeInviteHref}
			activeShareCopyPayload={activeShareCopyPayload}
			activeRewardLine={activeRewardLine}
		/>
	);
}

export function HeroActionClient(props: HeroActionClientProps) {
	const fallbackRewardLine =
		props.inviteHandoffHref && props.inviteRewardLine ? props.inviteRewardLine : props.rewardLine;

	return (
		<React.Suspense
			fallback={
				<HeroActionView
					activeInviteHref={props.inviteHandoffHref}
					activeShareCopyPayload={props.shareCopyPayload}
					activeRewardLine={fallbackRewardLine}
				/>
			}
		>
			<HeroActionWithSearchParams {...props} />
		</React.Suspense>
	);
}
