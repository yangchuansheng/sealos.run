import assert from 'node:assert/strict';
import test from 'node:test';
import { tokenizeCode } from './code-highlight.ts';

test('tokenizeCode preserves exact source text for known, plaintext, and unknown languages without HTML corruption', () => {
	const tsSource = 'const msg = "<script>alert(1)</script>";\n// comment & <tag>\n';
	const tsTokens = tokenizeCode(tsSource, 'typescript');
	assert.equal(tsTokens.map((t) => t.text).join(''), tsSource);
	assert.ok(tsTokens.some((t) => t.className?.includes('hljs-keyword')));
	assert.ok(tsTokens.some((t) => t.className?.includes('hljs-string')));
	assert.ok(tsTokens.some((t) => t.className?.includes('hljs-comment')));

	const unknownSource = 'plain <tag> & "quotes"';
	const plainTokens = tokenizeCode(unknownSource, 'nonexistent-lang-xyz');
	assert.deepEqual(plainTokens, [{ text: unknownSource }]);

	const explicitPlain = tokenizeCode(unknownSource, 'plaintext');
	assert.deepEqual(explicitPlain, [{ text: unknownSource }]);

	assert.deepEqual(tokenizeCode('', 'typescript'), []);
});

test('tokenizeCode handles nested highlight scopes such as bash strings with variables', () => {
	const bashSource = 'echo "hello ${USER} & <test>"\n';
	const tokens = tokenizeCode(bashSource, 'bash');
	assert.equal(tokens.map((t) => t.text).join(''), bashSource);
	assert.ok(tokens.length >= 2);
});
