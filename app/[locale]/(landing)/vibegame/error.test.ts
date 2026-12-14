import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

test('Vibe Game infrastructure failures render a recoverable unavailable page', async () => {
	const { default: VibeGameErrorBoundary } = await import('./error.tsx');
	const html = renderToStaticMarkup(
		React.createElement(VibeGameErrorBoundary, { error: new Error('offline'), reset: () => {} }),
	);
	assert.match(html, /游戏暂时无法打开/);
	assert.match(html, /重试/);
	assert.equal(html.includes('digest'), false);
});
