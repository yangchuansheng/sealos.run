'use client';

import { AlertCircle, Check, Copy } from 'lucide-react';
import React from 'react';
import { cn } from '@/libs/utils/styling';

interface CodeBlockClientProps {
	code: string;
	language: string;
	children: React.ReactNode;
}

type CopyState = 'idle' | 'copied' | 'failed';

export function CodeBlockClient({ code, language, children }: CodeBlockClientProps) {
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
		if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
			setCopyState('failed');
			scheduleReset(seq, 4000);
			return;
		}
		try {
			await navigator.clipboard.writeText(code);
			if (copySeqRef.current !== seq) return;
			setCopyState('copied');
			scheduleReset(seq, 2000);
		} catch {
			if (copySeqRef.current !== seq) return;
			setCopyState('failed');
			scheduleReset(seq, 4000);
		}
	};

	const label = language && language !== 'plaintext' ? language : '';

	return (
		<div className='not-prose border-border bg-muted my-6 overflow-hidden rounded-md border'>
			<div className='border-border flex items-center justify-between gap-2 border-b px-4 py-2 text-xs'>
				<span className='text-muted-foreground truncate font-mono uppercase'>{label || 'code'}</span>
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
							'text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 rounded px-2 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]',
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
			</div>
			<pre className='overflow-x-auto p-4 font-mono text-sm leading-6'>{children}</pre>
		</div>
	);
}
