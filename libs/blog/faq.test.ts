import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { registerTsxTestHooks } from '../../scripts/register-tsx-hooks.ts';
import { getBlogFaqsMissingFromBody, getValidBlogFaqs } from './faq.ts';
import type { BlogBodyNode } from './schema.ts';

registerTsxTestHooks();

const visibleFaq = {
	question: '这个问题已经在正文里了吗？',
	answer: '是的，问题和答案都能在正文段落中找到。',
};
const missingFaq = {
	question: '这个问题的答案在哪里？',
	answer: '只在 FAQ 结构化数据里，正文没有对应内容。',
};

test('getValidBlogFaqs keeps only question and answer pairs with visible text', () => {
	assert.deepEqual(
		getValidBlogFaqs([visibleFaq, { question: '   ', answer: '答案' }, { question: '问题', answer: '\n' }]),
		[visibleFaq],
	);
});

test('getBlogFaqsMissingFromBody renders only FAQs not already visible in the article body', () => {
	const blocks: BlogBodyNode[] = [
		{
			type: 'heading',
			level: 2,
			id: 'faq',
			spans: [{ text: '常见问题（FAQ）' }],
		},
		{
			type: 'paragraph',
			spans: [{ text: visibleFaq.question }],
		},
		{
			type: 'paragraph',
			spans: [{ text: '是的，问题和答案都能在' }, { text: '正文段落', code: true }, { text: '中找到。' }],
		},
	];

	assert.deepEqual(getBlogFaqsMissingFromBody([visibleFaq, missingFaq], blocks), [missingFaq]);
});

test('getBlogFaqsMissingFromBody normalizes whitespace when comparing visible copy', () => {
	const blocks: BlogBodyNode[] = [
		{
			type: 'paragraph',
			spans: [{ text: '这个问题已经在正文里了吗？\n是的，  问题和答案都能在正文段落中找到。' }],
		},
	];

	assert.deepEqual(getBlogFaqsMissingFromBody([visibleFaq], blocks), []);
});

test('BlogFaqSection renders schema FAQs as visible question and answer copy', async () => {
	const { BlogFaqSection } = await import('../../app/[locale]/(landing)/blog/[slug]/components/BlogFaqSection.tsx');
	const html = renderToStaticMarkup(React.createElement(BlogFaqSection, { faqs: [visibleFaq, missingFaq] }));

	assert.match(html, /<h2[^>]*>常见问题<\/h2>/);
	assert.ok(html.includes(visibleFaq.question));
	assert.ok(html.includes(visibleFaq.answer));
	assert.ok(html.includes(missingFaq.question));
	assert.ok(html.includes(missingFaq.answer));
});

test('BlogFaqSection renders nothing when the article already contains every FAQ', async () => {
	const { BlogFaqSection } = await import('../../app/[locale]/(landing)/blog/[slug]/components/BlogFaqSection.tsx');

	assert.equal(renderToStaticMarkup(React.createElement(BlogFaqSection, { faqs: [] })), '');
});

test('buildBlogPostJsonLd keeps FAQPage schema in parity with the valid visible FAQ list', async () => {
	const { buildBlogPostJsonLd } = await import('./seo.ts');
	const jsonLd = buildBlogPostJsonLd({
		title: '测试文章',
		description: '测试描述',
		url: '/blog/test',
		faqs: [visibleFaq, { question: '', answer: '无效' }],
	});
	const faqNode = jsonLd['@graph'].find((node) => node['@type'] === 'FAQPage');

	assert.equal(faqNode?.['@id'], 'https://sealos.cn/blog/test#faq');
	assert.deepEqual(faqNode?.['mainEntity'], [
		{
			'@type': 'Question',
			name: visibleFaq.question,
			acceptedAnswer: {
				'@type': 'Answer',
				text: visibleFaq.answer,
			},
		},
	]);
});
