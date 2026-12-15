import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { parseDocxBlocksToNodes } from '../../../../../../libs/blog/docx-to-nodes.ts';
import { registerTsxTestHooks } from '../../../../../../scripts/register-tsx-hooks.ts';

registerTsxTestHooks({ stubNavigation: true });

test('blog image captions reach the rendered img alt attribute', async () => {
	const alt = 'Envoy 返回 503 时的四步排查流程：检查上游服务、路由、网络策略与日志。';
	const { nodes } = parseDocxBlocksToNodes(
		[
			{ block_id: 'root', block_type: 1, children: ['image'] },
			{ block_id: 'image', block_type: 27, image: { token: 'image-token', caption: { content: alt } } },
		],
		new Map([['image-token', { url: 'https://oss.example/diagram.png', width: 1600, height: 900 }]]),
	);
	const { FeishuBlogRenderer } = await import('./FeishuBlogRenderer.tsx');
	const html = renderToStaticMarkup(React.createElement(FeishuBlogRenderer, { blocks: nodes }));

	assert.match(html, /<img\b[^>]*\balt="Envoy 返回 503 时的四步排查流程/);
	assert.match(html, /width="1600"/);
	assert.match(html, /height="900"/);
	assert.match(html, /loading="lazy"/);
	assert.equal(html.includes('alt=""'), false);
});
