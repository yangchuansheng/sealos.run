import type React from 'react';

const PRICE_HIGHLIGHT_PATTERN = /¥\d+(?:\.\d+)?(?:[–-]¥\d+(?:\.\d+)?)?(?:\s*起)?(?:\s*\/\s*(?:月|天|GiB)(?:\s*起)?)?/g;

export function renderHighlightedPriceText(text: string): React.ReactNode[] {
	const nodes: React.ReactNode[] = [];
	let lastIndex = 0;
	for (const match of text.matchAll(PRICE_HIGHLIGHT_PATTERN)) {
		const start = match.index ?? 0;
		const token = match[0];
		if (start > lastIndex) {
			nodes.push(text.slice(lastIndex, start));
		}
		nodes.push(
			<strong
				key={`${start}:${token}`}
				className='font-semibold text-[#005bff] tabular-nums'
			>
				{token}
			</strong>,
		);
		lastIndex = start + token.length;
	}
	if (lastIndex < text.length) {
		nodes.push(text.slice(lastIndex));
	}
	return nodes;
}
