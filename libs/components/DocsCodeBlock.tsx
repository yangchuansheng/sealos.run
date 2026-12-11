'use client';

import { AlertCircle, Check, Copy } from 'lucide-react';
import React from 'react';
import { cn } from '@/libs/utils/styling';

export interface DocsCodeBlockProps extends React.ComponentPropsWithoutRef<'pre'> {
	title?: string;
	icon?: React.ReactNode;
	allowCopy?: boolean;
	keepBackground?: boolean;
	'data-language'?: string;
	'data-line-numbers'?: boolean | string;
	'data-line-numbers-start'?: number | string;
}

type CopyState = 'idle' | 'copied' | 'failed';

export function DocsCodeBlock({
	title,
	icon,
	allowCopy = true,
	keepBackground = false,
	className,
	style,
	children,
	'data-language': dataLanguage,
	'data-line-numbers': dataLineNumbers,
	'data-line-numbers-start': dataLineNumbersStart,
	...rest
}: DocsCodeBlockProps) {
	const preRef = React.useRef<HTMLPreElement>(null);
	const [copyState, setCopyState] = React.useState<CopyState>('idle');
	const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
	const copySeqRef = React.useRef(0);

	React.useEffect(() => {
		return () => {
			if (timerRef.current) {
				clearTimeout(timerRef.current);
			}
		};
	}, []);

	const scheduleReset = (seq: number, ms: number) => {
		if (timerRef.current) clearTimeout(timerRef.current);
		timerRef.current = setTimeout(() => {
			if (copySeqRef.current === seq) {
				setCopyState('idle');
			}
		}, ms);
	};

	const handleCopy = async () => {
		const seq = ++copySeqRef.current;
		const pre = preRef.current;
		let text = '';
		if (pre) {
			const clone = pre.cloneNode(true) as HTMLPreElement;
			for (const node of clone.querySelectorAll('.nd-copy-ignore')) {
				node.replaceWith('\n');
			}
			text = clone.textContent ?? '';
		}
		if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText || !text) {
			setCopyState('failed');
			scheduleReset(seq, 4000);
			return;
		}
		try {
			await navigator.clipboard.writeText(text);
			if (copySeqRef.current !== seq) return;
			setCopyState('copied');
			scheduleReset(seq, 2000);
		} catch {
			if (copySeqRef.current !== seq) return;
			setCopyState('failed');
			scheduleReset(seq, 4000);
		}
	};

	const headerLabel = title?.trim() || (dataLanguage && dataLanguage !== 'plaintext' ? dataLanguage : 'code');
	const hasLineNumbers = dataLineNumbers !== undefined && dataLineNumbers !== false;
	const lineStart = Number(dataLineNumbersStart ?? 1);
	const lineCounterSet = hasLineNumbers && Number.isFinite(lineStart) ? `line ${lineStart - 1}` : undefined;

	return (
		<figure
			dir='ltr'
			data-line-numbers={hasLineNumbers ? '' : undefined}
			className={cn(
				'shiki not-prose bg-fd-card my-4 overflow-hidden rounded-xl border text-sm shadow-sm',
				keepBackground && 'bg-(--shiki-light-bg) dark:bg-(--shiki-dark-bg)',
			)}
		>
			<div className='border-border bg-muted/50 text-muted-foreground flex h-9 items-center justify-between gap-2 border-b px-3.5 text-xs'>
				<div className='flex min-w-0 flex-1 items-center gap-2'>
					{typeof icon === 'string' ? (
						<span
							aria-hidden='true'
							className='shrink-0 [&_svg]:size-3.5'
							// biome-ignore lint/security/noDangerouslySetInnerHtml: trusted build-time SVG icon from Fumadocs rehypeCode
							dangerouslySetInnerHTML={{ __html: icon }}
						/>
					) : (
						icon && <span className='shrink-0 [&_svg]:size-3.5'>{icon}</span>
					)}
					<figcaption className='min-w-0 flex-1 truncate font-mono'>{headerLabel}</figcaption>
				</div>
				{allowCopy && (
					<div className='flex shrink-0 items-center gap-2'>
						<span
							aria-live='polite'
							className={cn('text-[11px]', copyState === 'failed' ? 'text-amber-700' : 'sr-only')}
						>
							{copyState === 'copied'
								? '代码已复制到剪贴板'
								: copyState === 'failed'
									? '复制失败，请手动选中复制'
									: ''}
						</span>
						<button
							type='button'
							onClick={handleCopy}
							aria-label={
								copyState === 'copied'
									? '已复制代码'
									: copyState === 'failed'
										? '请手动复制代码'
										: '复制代码'
							}
							className={cn(
								'text-muted-foreground hover:text-foreground inline-flex items-center gap-1 rounded px-1.5 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]',
								copyState === 'copied' && 'text-brand',
								copyState === 'failed' && 'text-amber-700',
							)}
						>
							{copyState === 'copied' ? (
								<Check
									className='size-3.5'
									aria-hidden='true'
								/>
							) : copyState === 'failed' ? (
								<AlertCircle
									className='size-3.5'
									aria-hidden='true'
								/>
							) : (
								<Copy
									className='size-3.5'
									aria-hidden='true'
								/>
							)}
							<span>
								{copyState === 'copied' ? '已复制' : copyState === 'failed' ? '请手动复制' : '复制'}
							</span>
						</button>
					</div>
				)}
			</div>
			<section
				// biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable code viewport must be keyboard-focusable per WCAG 2.1.1
				tabIndex={0}
				aria-label={`${headerLabel} 代码块`}
				style={lineCounterSet ? { counterSet: lineCounterSet } : undefined}
				className='fd-scroll-container max-h-[600px] overflow-auto py-3.5 text-[0.8125rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#005bff]'
			>
				<pre
					ref={preRef}
					{...rest}
					style={style}
					className={cn('min-w-full w-max px-4 *:flex *:flex-col', className)}
				>
					{children}
				</pre>
			</section>
		</figure>
	);
}
