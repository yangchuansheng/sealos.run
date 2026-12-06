'use client';

import { Check, Copy } from 'lucide-react';
import React from 'react';
import { cn } from '@/libs/utils/styling';

interface CodeBlockClientProps {
	code: string;
	language: string;
	children: React.ReactNode;
}

export function CodeBlockClient({ code, language, children }: CodeBlockClientProps) {
	const [copied, setCopied] = React.useState(false);
	const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

	React.useEffect(() => {
		return () => {
			if (timerRef.current) {
				clearTimeout(timerRef.current);
			}
		};
	}, []);

	const handleCopy = async () => {
		try {
			await navigator.clipboard.writeText(code);
			setCopied(true);
			if (timerRef.current) clearTimeout(timerRef.current);
			timerRef.current = setTimeout(() => setCopied(false), 2000);
		} catch {
			// Ignore clipboard permission errors in restricted browser contexts.
		}
	};

	const label = language && language !== 'plaintext' ? language : '';

	return (
		<div className='not-prose border-border bg-muted my-6 overflow-hidden rounded-md border'>
			<div className='border-border flex items-center justify-between border-b px-4 py-2 text-xs'>
				<span className='text-muted-foreground font-mono uppercase'>{label || 'code'}</span>
				<button
					type='button'
					onClick={handleCopy}
					aria-label={copied ? '已复制代码' : '复制代码'}
					className={cn(
						'text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 rounded px-2 py-1 transition-colors',
						copied && 'text-primary',
					)}
				>
					{copied ? <Check className='size-3.5' /> : <Copy className='size-3.5' />}
					<span>{copied ? '已复制' : '复制'}</span>
				</button>
			</div>
			<pre className='overflow-x-auto p-4 font-mono text-sm leading-6'>{children}</pre>
		</div>
	);
}
