'use client';

import { ChevronDown } from 'lucide-react';
import React from 'react';
import { useTranslations } from '@/libs/i18n/client';
import { cn } from '@/libs/utils/styling';
import { useTocHeadings } from '../utils/useTocHeadings';
import { useTocSvg } from '../utils/useTocSvg';
import TocBackgroundSVG from './TocBackgroundSVG';
import TocHighlightSVG from './TocHighlightSVG';

export function TableOfContents() {
	const t = useTranslations('pages.blog.tableOfContents');
	const containerRef = React.useRef<HTMLOListElement>(null);
	const containerWrapperRef = React.useRef<HTMLDivElement>(null);
	const rawId = React.useId();
	const gradientId = `highlight-gradient-${rawId.replace(/:/g, '')}`;
	const listId = `blog-toc-list-${rawId.replace(/:/g, '')}`;
	const [isExpanded, setIsExpanded] = React.useState(true);

	const { toc, activeId, visibleHeadings } = useTocHeadings();
	const { svg, highlightSvg } = useTocSvg(toc, activeId, visibleHeadings, containerRef);

	const [containerHeight, setContainerHeight] = React.useState<number | undefined>(undefined);

	React.useEffect(() => {
		if (!isExpanded) return;
		const updateHeight = () => {
			if (containerWrapperRef.current) {
				const rect = containerWrapperRef.current.getBoundingClientRect();
				const viewportHeight = window.innerHeight;
				const topOffset = rect.top;
				const availableHeight = viewportHeight - topOffset - 20;
				setContainerHeight(Math.max(200, availableHeight));
			}
		};

		updateHeight();
		window.addEventListener('resize', updateHeight);
		window.addEventListener('scroll', updateHeight, { passive: true });

		return () => {
			window.removeEventListener('resize', updateHeight);
			window.removeEventListener('scroll', updateHeight);
		};
	}, [isExpanded]);

	if (toc.length === 0) return null;

	return (
		<nav
			aria-label='文章目录'
			className='sticky top-20'
		>
			<div className='mb-3 flex items-center justify-between gap-2'>
				<div className='flex items-center gap-2.5'>
					<svg
						className='text-muted-foreground size-4'
						viewBox='0 0 16 16'
						fill='none'
						xmlns='http://www.w3.org/2000/svg'
						aria-hidden='true'
					>
						<path
							d='M2 3h12M2 8h12M2 13h12'
							stroke='currentColor'
							strokeWidth='2'
							strokeLinecap='round'
						/>
					</svg>
					<h2 className='text-foreground text-base font-semibold'>{t('title')}</h2>
				</div>
				<button
					type='button'
					aria-expanded={isExpanded}
					aria-controls={listId}
					onClick={() => setIsExpanded((prev) => !prev)}
					className='text-muted-foreground hover:text-foreground inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
				>
					<span>{isExpanded ? '收起' : '展开'}</span>
					<ChevronDown
						className={cn('size-3.5 transition-transform duration-150', isExpanded && 'rotate-180')}
						aria-hidden='true'
					/>
				</button>
			</div>

			{isExpanded && (
				<div
					id={listId}
					ref={containerWrapperRef}
					className='relative overflow-visible overflow-y-auto pr-2'
					style={{
						paddingLeft: '16px',
						maxHeight: containerHeight ? `${containerHeight}px` : undefined,
					}}
				>
					{svg && (
						<TocBackgroundSVG
							path={svg.path}
							width={svg.width}
							height={svg.height}
						/>
					)}
					{highlightSvg && (
						<TocHighlightSVG
							path={highlightSvg.path}
							width={highlightSvg.width}
							height={highlightSvg.height}
							gradientId={gradientId}
							gradientStart={highlightSvg.gradientStart}
							gradientEnd={highlightSvg.gradientEnd}
						/>
					)}
					<ol
						ref={containerRef}
						className='relative space-y-1.5 pl-4 text-sm'
						style={{ paddingLeft: '1rem' }}
					>
						{toc.map((item) => (
							<li
								key={item.id}
								className={cn(item.level === 3 && 'ml-3')}
							>
								<a
									href={`#${item.id}`}
									className={cn(
										'text-muted-foreground hover:text-foreground block py-1 leading-snug transition-colors',
										activeId === item.id && 'text-brand font-medium',
									)}
								>
									{item.text}
								</a>
							</li>
						))}
					</ol>
				</div>
			)}
		</nav>
	);
}
