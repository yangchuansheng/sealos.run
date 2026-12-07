'use client';

import {
	FlatArrowRightIcon,
	Number01Icon,
	Number02Icon,
	Number03Icon,
	Number04Icon,
	Number05Icon,
	StarIcon,
	TrendIcon,
} from '@/assets/icons';
import type { AppStoreTrendItem } from '@/libs/appstore/types';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { AppStoreIcon } from '../components/AppStoreIcon';

const rankIconMap = {
	1: Number01Icon,
	2: Number02Icon,
	3: Number03Icon,
	4: Number04Icon,
	5: Number05Icon,
} as const;

function TrendRow({ data }: { data: AppStoreTrendItem }) {
	const rankIcon = rankIconMap[data.rank] ?? Number01Icon;
	const detailHref = `/products/app-store/${data.slug}`;

	return (
		<Link
			href={detailHref}
			className='group flex flex-col gap-4 border-b border-white p-6 transition-colors last:border-b-0 hover:bg-white/70 sm:flex-row sm:items-center sm:justify-between md:gap-8 md:px-9 md:py-8'
		>
			<div className='flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center md:gap-8'>
				<div className='flex items-center gap-4'>
					<div className='text-brand size-6'>
						<Icon
							src={rankIcon}
							className='size-full'
						/>
					</div>
				</div>

				<div className='flex min-w-0 items-center gap-5'>
					<div className='flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-zinc-50'>
						<AppStoreIcon
							alt={data.title}
							fallbackClassName='size-10'
							imageClassName='object-contain'
							src={data.thumbnail}
							className='size-10'
						/>
					</div>

					<div className='flex min-w-0 flex-col'>
						<p className='text-foreground group-hover:text-brand truncate text-lg leading-normal font-medium text-nowrap transition-colors'>
							{data.title}
						</p>
						<p className='text-muted-foreground truncate text-sm leading-normal font-normal text-nowrap'>
							{data.description}
						</p>
					</div>
				</div>
			</div>

			<div className='flex shrink-0 items-center gap-3 md:gap-9'>
				<div className='text-muted-foreground order-2 flex items-center gap-4 text-base leading-normal font-normal sm:order-1'>
					<div className='flex items-center gap-1'>
						<div className='text-brand size-6'>
							<Icon
								src={StarIcon}
								className='size-full'
							/>
						</div>
						<span>{data.starsText ?? '-'}</span>
					</div>
					<div className='flex items-center gap-1'>
						<div className='text-brand size-6'>
							<Icon
								src={TrendIcon}
								className='size-full'
							/>
						</div>
						<span>{data.trendDeltaText ?? '-'}</span>
					</div>
				</div>

				<span className='border-border group-hover:border-brand group-hover:text-brand order-1 inline-flex h-10 shrink-0 items-center gap-2 rounded-full border bg-white px-4 text-sm font-medium text-zinc-900 transition-colors sm:order-2'>
					<span>查看详情</span>
					<Icon
						src={FlatArrowRightIcon}
						className='size-4 transition-transform group-hover:translate-x-0.5'
						aria-hidden
					/>
				</span>
			</div>
		</Link>
	);
}

export function TrendsSection({ trends }: { trends: AppStoreTrendItem[] }) {
	return (
		<div className='flex w-full flex-col items-start gap-9'>
			<div className='flex items-center gap-4'>
				<div className='text-foreground size-6'>
					<Icon
						src={TrendIcon}
						className='text-brand size-full'
					/>
				</div>
				<p className='text-foreground text-3xl leading-none font-semibold'>
					<span>本周</span>
					<span className='text-brand'>趋势</span>
				</p>
			</div>

			<div className='w-full bg-zinc-100'>
				{trends.map((t) => (
					<TrendRow
						key={t.slug}
						data={t}
					/>
				))}
			</div>
		</div>
	);
}
