import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDocxBlocksToNodes } from './docx-to-nodes.ts';
import type { RawDocxBlock } from './feishu-client.ts';
import { compileMarkdownToDocx } from './markdown-to-docx.ts';

test('compiles headings, paragraphs, links, nested lists, quotes, dividers, code, Callout, tables, and image:<key> placeholders', () => {
	const md = [
		'## 第一节',
		'',
		'看 **粗体** *斜体* ~~删除~~ [这里](/blog/a) 和 `code`。',
		'',
		'> 引用一段话',
		'',
		'---',
		'',
		'1. 第一步',
		'   - 子步骤',
		'2. 第二步',
		'',
		'<Callout type="warning" title="注意">',
		'这里是提示内容。',
		'</Callout>',
		'',
		'```typescript',
		'const x = 1;',
		'```',
		'',
		'| 列1 | 列2 |',
		'| --- | --- |',
		'| A | B |',
		'',
		'![架构图](image:img_1)',
	].join('\n');
	const out = compileMarkdownToDocx(md);
	assert.ok(out.childrenId.length >= 8);
	assert.equal(out.imagePlaceholders.length, 1);
	assert.equal(out.imagePlaceholders[0]?.imageKey, 'img_1');
	const types = out.descendants.map((b) => b['block_type']);
	assert.ok(types.includes(4)); // heading2
	assert.ok(types.includes(15)); // quote
	assert.ok(types.includes(22)); // divider
	assert.ok(types.includes(13)); // ordered
	assert.ok(types.includes(12)); // bullet (nested)
	assert.ok(types.includes(19)); // callout
	assert.ok(types.includes(14)); // code
	assert.ok(types.includes(31)); // table
	assert.ok(types.includes(27)); // image
	assert.deepEqual(out.descendants.find((block) => block['block_type'] === 27)?.['image'], {
		caption: { content: '架构图' },
	});
	const serialized = JSON.stringify(out.descendants);
	assert.ok(!serialized.includes('merge_info'));
	assert.ok(serialized.includes(encodeURIComponent('https://sealos.cn/blog/a')));
});

test('rejects raw unsafe HTML tags such as <script> or <iframe>', () => {
	assert.throws(() => compileMarkdownToDocx('hello\n\n<script>alert(1)</script>'), /HTML|不支持/i);
	assert.throws(() => compileMarkdownToDocx('<iframe src="https://evil.test"></iframe>'), /HTML|不支持/i);
});

test('keeps indented fenced code blocks nested inside ordered list items without resetting numbering or baking indentation', () => {
	const md = [
		'1. **Pod 无法启动**',
		'',
		'   ```bash',
		'   kubectl describe pod demo',
		'   kubectl logs demo',
		'   ```',
		'',
		'2. **YAML 配置**',
		'',
		'   ```yaml',
		'   limits:',
		'     cpu: 500m',
		'   ```',
		'',
		'3. **直接紧跟代码块**',
		'   ```bash',
		'   kubectl get nodes',
		'   ```',
	].join('\n');

	const compiled = compileMarkdownToDocx(md);
	const blocks: RawDocxBlock[] = [
		{ block_id: 'root', block_type: 1, children: compiled.childrenId },
		...(compiled.descendants as unknown as RawDocxBlock[]),
	];
	const { nodes } = parseDocxBlocksToNodes(blocks, new Map());
	assert.equal(nodes.length, 1, 'all 3 numbered steps must stay in a single ordered list');
	const list = nodes[0];
	assert.equal(list?.type, 'list');
	if (list?.type === 'list') {
		assert.equal(list.ordered, true);
		assert.equal(list.items.length, 3);
		assert.deepEqual(list.items[0]?.children, [
			{ type: 'code', language: 'bash', code: 'kubectl describe pod demo\nkubectl logs demo' },
		]);
		assert.deepEqual(list.items[1]?.children, [{ type: 'code', language: 'yaml', code: 'limits:\n  cpu: 500m' }]);
		assert.deepEqual(list.items[2]?.children, [{ type: 'code', language: 'bash', code: 'kubectl get nodes' }]);
	}
});

test('empty table cells and empty blockquotes emit non-empty Feishu text_run elements', () => {
	const md = ['| Col1 | Col2 |', '| --- | --- |', '| a |  |', '', '> '].join('\n');
	const compiled = compileMarkdownToDocx(md);
	for (const block of compiled.descendants) {
		if (block['block_type'] === 2) {
			const elements = (block['text'] as { elements?: unknown[] })?.elements ?? [];
			assert.ok(elements.length >= 1, 'table cell text block must not emit elements: []');
		}
		if (block['block_type'] === 15) {
			const elements = (block['quote'] as { elements?: unknown[] })?.elements ?? [];
			assert.ok(elements.length >= 1, 'empty quote block must not emit elements: []');
		}
	}
});

test('parses nested inline markdown such as bold links, emphasized links, and inline code inside links', () => {
	const md = [
		'**[粗体链接](/blog/a)** 与 [**粗体文字**](/blog/b)',
		'',
		'*斜体 [斜体链接](/blog/c)* 与 [含 `code` 的链接](/blog/d) 与 ***粗斜体***',
	].join('\n');
	const compiled = compileMarkdownToDocx(md);
	const blocks: RawDocxBlock[] = [
		{ block_id: 'root', block_type: 1, children: compiled.childrenId },
		...(compiled.descendants as unknown as RawDocxBlock[]),
	];
	const { nodes } = parseDocxBlocksToNodes(blocks, new Map());
	assert.equal(nodes.length, 2);

	const p1 = nodes[0];
	assert.equal(p1?.type, 'paragraph');
	if (p1?.type === 'paragraph') {
		assert.deepEqual(p1.spans, [
			{ text: '粗体链接', bold: true, href: '/blog/a', external: false },
			{ text: ' 与 ' },
			{ text: '粗体文字', bold: true, href: '/blog/b', external: false },
		]);
	}

	const p2 = nodes[1];
	assert.equal(p2?.type, 'paragraph');
	if (p2?.type === 'paragraph') {
		assert.deepEqual(p2.spans, [
			{ text: '斜体 ', italic: true },
			{ text: '斜体链接', italic: true, href: '/blog/c', external: false },
			{ text: ' 与 ' },
			{ text: '含 ', href: '/blog/d', external: false },
			{ text: 'code', code: true, href: '/blog/d', external: false },
			{ text: ' 的链接', href: '/blog/d', external: false },
			{ text: ' 与 ' },
			{ text: '粗斜体', bold: true, italic: true },
		]);
	}
});

test('adjacent emphasis spans keep their styles without leaking literal asterisks', () => {
	const md = '**加粗***斜体*\n\n*斜体***加粗**';
	const compiled = compileMarkdownToDocx(md);
	const blocks: RawDocxBlock[] = [
		{ block_id: 'root', block_type: 1, children: compiled.childrenId },
		...(compiled.descendants as unknown as RawDocxBlock[]),
	];
	const { nodes } = parseDocxBlocksToNodes(blocks, new Map());
	assert.equal(nodes.length, 2);
	assert.deepEqual(nodes[0], {
		type: 'paragraph',
		spans: [
			{ text: '加粗', bold: true },
			{ text: '斜体', italic: true },
		],
	});
	assert.deepEqual(nodes[1], {
		type: 'paragraph',
		spans: [
			{ text: '斜体', italic: true },
			{ text: '加粗', bold: true },
		],
	});
});

test('compiles GFM tables with 1-2 hyphen delimiter rows and alignment markers into Feishu table blocks', () => {
	const md = [
		'表前说明段落',
		'| 方案 | 费用 | 优点 | 缺点 |',
		'|-|-|-|-|',
		'| Sealos | 按量 | 免运维 | 需联网 |',
		'| 自建 | 固定 | 完全可控 | 运维重 |',
		'',
		'| A | B | C | D | E |',
		'|-|-:|-:|:-:|:---|',
		'| 1 | 2 | 3 | 4 | 5 |',
	].join('\n');

	const compiled = compileMarkdownToDocx(md);
	const tables = compiled.descendants.filter((b) => b['block_type'] === 31);
	assert.equal(tables.length, 2, 'both GFM tables must compile to Feishu table blocks (block_type=31)');
	assert.deepEqual((tables[0]?.['table'] as { property?: unknown })?.property, {
		row_size: 3,
		column_size: 4,
		header_row: true,
	});
	assert.deepEqual((tables[1]?.['table'] as { property?: unknown })?.property, {
		row_size: 2,
		column_size: 5,
		header_row: true,
	});

	const blocks: RawDocxBlock[] = [
		{ block_id: 'root', block_type: 1, children: compiled.childrenId },
		...(compiled.descendants as unknown as RawDocxBlock[]),
	];
	const { nodes } = parseDocxBlocksToNodes(blocks, new Map());
	assert.equal(nodes.length, 3);
	assert.equal(nodes[0]?.type, 'paragraph');
	assert.equal(nodes[1]?.type, 'table');
	assert.equal(nodes[2]?.type, 'table');
	if (nodes[1]?.type === 'table') {
		assert.equal(nodes[1].hasHeaderRow, true);
		assert.equal(nodes[1].rows.length, 3);
		assert.equal(nodes[1].rows[0]?.cells.length, 4);
		assert.deepEqual(nodes[1].rows[0]?.cells[0], [{ type: 'paragraph', spans: [{ text: '方案' }] }]);
		assert.deepEqual(nodes[1].rows[2]?.cells[3], [{ type: 'paragraph', spans: [{ text: '运维重' }] }]);
	}
	if (nodes[2]?.type === 'table') {
		assert.equal(nodes[2].hasHeaderRow, true);
		assert.equal(nodes[2].rows.length, 2);
		assert.equal(nodes[2].rows[0]?.cells.length, 5);
		assert.deepEqual(nodes[2].rows[1]?.cells[4], [{ type: 'paragraph', spans: [{ text: '5' }] }]);
	}
});

test('a pathological run of unmatched brackets compiles quickly without quadratic CPU', () => {
	const md = `[${'['.repeat(100_000)}`;
	const started = Date.now();
	const compiled = compileMarkdownToDocx(md);
	const elapsed = Date.now() - started;
	assert.ok(elapsed < 2000, `unmatched bracket run took ${elapsed}ms; must stay linear`);
	const serialized = JSON.stringify(compiled.descendants);
	assert.ok(serialized.includes('['), 'brackets degrade to literal text');
});
