'use client';

import { useSearchParams } from 'next/navigation';
import React from 'react';
import { CopyIcon } from '@/app/[locale]/(landing)/use-cases/deepseek-harness/components/CopyIcon';
import { buildInviteHandoffHref } from '@/app/[locale]/(landing)/use-cases/deepseek-harness/utils/invite';
import { FlatArrowRightIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { renderHighlightedPriceText } from '../../_shared/highlight-price-text';

const ZEABUR_MIGRATION_DOWNLOADS_HREF = '/downloads?from=/use-cases/migrate-from-zeabur';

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

export interface HeroActionClientProps {
	inviteHandoffHref: string | null;
	rewardLine: string;
}

function HeroActionView({ activeInviteHref, rewardLine }: { activeInviteHref: string | null; rewardLine: string }) {
	return (
		<div className='flex flex-col items-center'>
			<div className='flex flex-wrap items-center justify-center gap-3'>
				<Link
					href={activeInviteHref ?? ZEABUR_MIGRATION_DOWNLOADS_HREF}
					data-track='cta_click'
					data-track-label='zeabur_hero_download'
					className='group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#171717] px-7 text-base font-medium text-white transition-colors hover:bg-black active:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
				>
					<span>{activeInviteHref ? '领取邀请礼并下载' : '下载 Sealos'}</span>
					<Icon
						src={FlatArrowRightIcon}
						className='size-4 shrink-0 transition-transform group-hover:translate-x-0.5'
						aria-hidden
					/>
				</Link>

				<a
					href='#migration-prompt'
					className='inline-flex h-12 items-center justify-center gap-2 rounded-full border border-zinc-300/90 bg-white px-6 text-sm font-medium text-zinc-700 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors hover:border-zinc-400 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
				>
					<CopyIcon className='size-3.5 text-zinc-400' />
					<span>获取迁移 Prompt ↓</span>
				</a>
			</div>

			<div className='mt-3 flex flex-wrap items-center justify-center gap-2.5'>
				<p className='inline-flex items-center gap-1.5 rounded-full border border-[#005bff]/18 bg-white/90 px-3.5 py-1 text-[13px] leading-5 text-[#404040] shadow-[0_1px_2px_rgba(0,91,255,0.06)] backdrop-blur-xs'>
					<span className='text-[#005bff]'>
						<RewardIcon />
					</span>
					<span>{renderHighlightedPriceText(rewardLine)}</span>
				</p>
			</div>
		</div>
	);
}

function HeroActionWithSearchParams({ inviteHandoffHref, rewardLine }: HeroActionClientProps) {
	const searchParams = useSearchParams();
	const clientInviteHref = buildInviteHandoffHref(searchParams?.get('invite') ?? undefined);

	return (
		<HeroActionView
			activeInviteHref={clientInviteHref ?? inviteHandoffHref}
			rewardLine={rewardLine}
		/>
	);
}

export function HeroActionClient(props: HeroActionClientProps) {
	return (
		<React.Suspense
			fallback={
				<HeroActionView
					activeInviteHref={props.inviteHandoffHref}
					rewardLine={props.rewardLine}
				/>
			}
		>
			<HeroActionWithSearchParams {...props} />
		</React.Suspense>
	);
}
