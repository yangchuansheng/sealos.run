import type { BlogBodyNode, BlogInlineSpan } from './schema.ts';

export interface BlogFaqItem {
	question: string;
	answer: string;
}

export function getValidBlogFaqs(faqs: readonly BlogFaqItem[] | undefined): BlogFaqItem[] {
	return (faqs ?? []).filter((item) => item.question.trim() && item.answer.trim());
}

function spansText(spans: readonly BlogInlineSpan[]): string {
	return spans.map((span) => span.text).join('');
}

function nodeText(node: BlogBodyNode): string {
	switch (node.type) {
		case 'heading':
		case 'paragraph':
			return spansText(node.spans);
		case 'list':
			return node.items
				.map((item) => [spansText(item.spans), ...(item.children ?? []).map(nodeText)].join('\n'))
				.join('\n');
		case 'code':
			return node.code;
		case 'quote':
			return node.children.map(nodeText).join('\n');
		case 'callout':
			return [node.title ?? '', ...node.children.map(nodeText)].join('\n');
		case 'image':
			return '';
		case 'table':
			return node.rows
				.flatMap((row) => row.cells)
				.flatMap((cell) => cell.map(nodeText))
				.join('\n');
		case 'divider':
			return '';
	}
}

function normalizeVisibleText(value: string): string {
	return value.replace(/\s+/g, '');
}

export function getBlogFaqsMissingFromBody(
	faqs: readonly BlogFaqItem[],
	blocks: readonly BlogBodyNode[],
): BlogFaqItem[] {
	const bodyText = normalizeVisibleText(blocks.map(nodeText).join('\n'));
	return faqs.filter((faq) => {
		const question = normalizeVisibleText(faq.question);
		const answer = normalizeVisibleText(faq.answer);
		return !question || !answer || !bodyText.includes(`${question}${answer}`);
	});
}
