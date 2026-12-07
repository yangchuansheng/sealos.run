import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBlogRssXml } from './rss.ts';

test('buildBlogRssXml produces valid RSS 2.0 feed with escaped XML, deduplicated URLs, and RFC-2822 dates', () => {
	const xml = buildBlogRssXml({
		siteUrl: 'https://sealos.cn',
		posts: [
			{
				title: 'Deploy AI & <Kubernetes> "Fast"',
				description: "Guide for Sealos's <Agent> & Postgres",
				url: '/blog/deploy-ai',
				date: '2026-12-07',
				author: 'Sealos 工程团队',
				category: 'AI Agent 实战',
			},
			{
				title: 'Duplicate Locale Prefix',
				description: 'Should be deduplicated',
				url: '/zh/blog/deploy-ai',
				date: '2026-12-07',
			},
			{
				title: 'Post With Invalid Date',
				description: 'No pubDate emitted',
				url: '/blog/no-date',
				date: '2026-02-31',
			},
		],
	});

	assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
	assert.ok(
		xml.includes(
			'<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
		),
	);
	assert.ok(xml.includes('<link>https://sealos.cn/blog</link>'));
	assert.ok(xml.includes('href="https://sealos.cn/blog/rss.xml" rel="self" type="application/rss+xml"'));
	assert.ok(xml.includes('<language>zh-CN</language>'));
	assert.ok(xml.includes('<title>Deploy AI &amp; &lt;Kubernetes&gt; &quot;Fast&quot;</title>'));
	assert.ok(xml.includes('<description>Guide for Sealos&apos;s &lt;Agent&gt; &amp; Postgres</description>'));
	assert.ok(xml.includes('<guid isPermaLink="true">https://sealos.cn/blog/deploy-ai</guid>'));
	assert.ok(xml.includes('<pubDate>Mon, 07 Dec 2026 00:00:00 GMT</pubDate>'));
	assert.ok(xml.includes('<category>AI Agent 实战</category>'));
	assert.ok(xml.includes('<dc:creator>Sealos 工程团队</dc:creator>'));
	assert.equal(xml.includes('<author>'), false, 'RSS 2.0 <author> requires an email address; use <dc:creator>');
	assert.equal(xml.match(/<item>/g)?.length, 2, 'duplicate URL should only appear once');
	assert.equal(xml.match(/<pubDate>/g)?.length, 1, 'invalid date should not emit pubDate');
});

test('buildBlogRssXml strips XML 1.0 illegal control characters and lone surrogates while keeping valid whitespace and emoji', () => {
	const xml = buildBlogRssXml({
		siteUrl: 'https://sealos.cn',
		posts: [
			{
				title: `Clean\u0000Title\u0007With\u000BControls\u000CAnd\u001FEnd 🚀`,
				description: `Line1\tTabbed\nLine2\r\nBad￾￿\uD800x\uDC00Ok`,
				url: '/blog/control-chars',
				category: `AI\u0008Agent`,
				author: `Sealos\u0001Team`,
			},
		],
	});

	assert.ok(xml.includes('<title>CleanTitleWithControlsAndEnd 🚀</title>'));
	assert.ok(xml.includes('<description>Line1\tTabbed\nLine2\r\nBadxOk</description>'));
	assert.ok(xml.includes('<category>AIAgent</category>'));
	assert.ok(xml.includes('<dc:creator>SealosTeam</dc:creator>'));
	for (const illegal of ['\u0000', '\u0001', '\u0007', '\u0008', '\u000B', '\u000C', '\u001F', '￾', '￿']) {
		assert.equal(xml.includes(illegal), false, `RSS XML must not contain U+${illegal.charCodeAt(0).toString(16)}`);
	}
});
