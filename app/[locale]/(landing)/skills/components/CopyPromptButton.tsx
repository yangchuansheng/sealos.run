'use client';

import React from 'react';
import { CheckIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';

async function writeClipboard(text: string) {
	try {
		await navigator.clipboard.writeText(text);
		return;
	} catch {
		const textarea = document.createElement('textarea');
		textarea.value = text;
		textarea.readOnly = true;
		textarea.style.opacity = '0';
		textarea.style.position = 'fixed';
		document.body.append(textarea);
		textarea.select();
		const copied = document.execCommand('copy');
		textarea.remove();
		if (!copied) throw new Error('Clipboard is unavailable');
	}
}

export function CopyPromptButton({ prompt }: { prompt: string }) {
	const [state, setState] = React.useState<'idle' | 'copied' | 'error'>('idle');
	const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	React.useEffect(() => () => clearTimeout(timeoutRef.current), []);

	const copyPrompt = async () => {
		clearTimeout(timeoutRef.current);
		try {
			await writeClipboard(prompt);
			setState('copied');
		} catch {
			setState('error');
		}
		timeoutRef.current = setTimeout(() => setState('idle'), 2400);
	};

	return (
		<button
			type='button'
			onClick={copyPrompt}
			className='inline-flex h-11 items-center justify-center gap-2 rounded-full border bg-white px-5 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-400 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
			data-track='cta_click'
			data-track-label='skills_copy_prompt'
		>
			{state === 'copied' && (
				<Icon
					src={CheckIcon}
					className='size-4'
					aria-hidden
				/>
			)}
			<span aria-live='polite'>
				{state === 'idle' && '复制部署提示词'}
				{state === 'copied' && '已复制'}
				{state === 'error' && '复制失败，请手动选择'}
			</span>
		</button>
	);
}
