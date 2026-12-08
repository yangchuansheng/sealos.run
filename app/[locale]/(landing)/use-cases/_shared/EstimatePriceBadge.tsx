import { cn } from '@/libs/utils/styling';

const BASE_CLASS =
	'inline-flex w-fit shrink-0 items-center justify-center self-center whitespace-nowrap rounded-md bg-zinc-200/75 px-2 py-0.5 text-xs font-medium text-zinc-600';

export interface EstimatePriceBadgeProps {
	className?: string;
}

export function EstimatePriceBadge({ className }: EstimatePriceBadgeProps) {
	return (
		<span
			data-slot='badge'
			className={className ? cn(BASE_CLASS, className) : BASE_CLASS}
		>
			预估价
		</span>
	);
}
