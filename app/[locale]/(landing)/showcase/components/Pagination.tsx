import { Button } from '@/libs/components/ui/button';
import { Link } from '@/libs/i18n/navigation';
import { buildShowcaseHref } from '@/libs/showcase/filters';
import { getPageItems } from '@/libs/showcase/pagination';
import { cn } from '@/libs/utils/styling';

type ListSearch = { query: string };

function StepLink({
	page,
	enabled,
	query,
	children,
}: ListSearch & { page: number; enabled: boolean; children: string }) {
	return (
		<Button
			asChild={enabled}
			variant='outline'
			size='sm'
			disabled={!enabled}
			className='h-9 rounded-full border-[#e5e5e5] bg-white px-3.5 text-sm font-normal text-[#171717] shadow-none'
		>
			{enabled ? (
				<Link
					href={buildShowcaseHref({ page, query })}
					scroll={false}
				>
					{children}
				</Link>
			) : (
				children
			)}
		</Button>
	);
}

export function Pagination({ page, pageCount, query }: ListSearch & { page: number; pageCount: number }) {
	return (
		<nav
			aria-label='作品列表分页'
			className='mt-12 flex items-center justify-center gap-2.5'
		>
			<StepLink
				page={page - 1}
				enabled={page > 1}
				query={query}
			>
				上一页
			</StepLink>
			<span className='text-muted-foreground px-2 text-sm tabular-nums sm:hidden'>
				{page} / {pageCount}
			</span>
			<div className='hidden items-center gap-2.5 sm:flex'>
				{getPageItems(page, pageCount).map((item, index) =>
					item === 'ellipsis' ? (
						<span
							// biome-ignore lint/suspicious/noArrayIndexKey: at most two gaps, in fixed positions
							key={`gap-${index}`}
							className='px-1 text-sm text-[#9ca3af] select-none'
						>
							…
						</span>
					) : (
						<Button
							key={item}
							asChild
							variant='outline'
							size='sm'
							className={cn(
								'size-9 rounded-full border bg-white p-0 text-sm tabular-nums shadow-none',
								item === page
									? 'border-[#005bff] font-semibold text-[#005bff]'
									: 'border-transparent font-normal text-[#171717]',
							)}
						>
							<Link
								href={buildShowcaseHref({ page: item, query })}
								scroll={false}
								aria-current={item === page ? 'page' : undefined}
								aria-label={`第 ${item} 页`}
							>
								{item}
							</Link>
						</Button>
					),
				)}
			</div>
			<StepLink
				page={page + 1}
				enabled={page < pageCount}
				query={query}
			>
				下一页
			</StepLink>
		</nav>
	);
}
