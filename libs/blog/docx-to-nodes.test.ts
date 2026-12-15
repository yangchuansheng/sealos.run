import assert from 'node:assert/strict';
import test from 'node:test';
import { extractDocxImageTokens, parseDocxBlocksToNodes } from './docx-to-nodes.ts';

test('downgrades Heading1 to h2, deduplicates Chinese heading IDs, groups nested lists, and maps Callout colors & title', () => {
	const blocks = [
		{ block_id: 'root', block_type: 1, children: ['h1a', 'h2b', 'o1', 'o2', 'c1', 't1', 'img1'] },
		{ block_id: 'h1a', block_type: 3, heading1: { elements: [{ text_run: { content: '架构说明' } }] } },
		{ block_id: 'h2b', block_type: 4, heading2: { elements: [{ text_run: { content: '架构说明' } }] } },
		{
			block_id: 'o1',
			block_type: 13,
			ordered: { elements: [{ text_run: { content: '步骤一' } }] },
			children: ['b1'],
		},
		{ block_id: 'b1', block_type: 12, bullet: { elements: [{ text_run: { content: '子项' } }] } },
		{ block_id: 'o2', block_type: 13, ordered: { elements: [{ text_run: { content: '步骤二' } }] } },
		{ block_id: 'c1', block_type: 19, callout: { background_color: 3 }, children: ['ct', 'cp1'] },
		{
			block_id: 'ct',
			block_type: 2,
			text: { elements: [{ text_run: { content: '注意', text_element_style: { bold: true } } }] },
		},
		{ block_id: 'cp1', block_type: 2, text: { elements: [{ text_run: { content: '警告文本' } }] } },
		{
			block_id: 't1',
			block_type: 31,
			table: {
				property: {
					row_size: 2,
					column_size: 2,
					header_row: true,
					merge_info: [
						{ row_span: 1, col_span: 1 },
						{ row_span: 1, col_span: 1 },
						{ row_span: 1, col_span: 1 },
						{ row_span: 1, col_span: 1 },
					],
				},
			},
			children: ['tc1', 'tc2', 'tc3', 'tc4'],
		},
		{ block_id: 'tc1', block_type: 32, children: ['tp1'] },
		{ block_id: 'tp1', block_type: 2, text: { elements: [{ text_run: { content: '列A' } }] } },
		{ block_id: 'tc2', block_type: 32, children: ['tp2'] },
		{ block_id: 'tp2', block_type: 2, text: { elements: [{ text_run: { content: '列B' } }] } },
		{ block_id: 'tc3', block_type: 32, children: ['tp3'] },
		{ block_id: 'tp3', block_type: 2, text: { elements: [{ text_run: { content: '1' } }] } },
		{ block_id: 'tc4', block_type: 32, children: ['tp4'] },
		{ block_id: 'tp4', block_type: 2, text: { elements: [{ text_run: { content: '2' } }] } },
		{ block_id: 'img1', block_type: 27, image: { token: 'img_token_1', width: 800, height: 400 } },
	];
	assert.deepEqual(extractDocxImageTokens(blocks), ['img_token_1']);
	const { nodes, plainText } = parseDocxBlocksToNodes(
		blocks,
		new Map([['img_token_1', { url: 'https://oss.example/a.png', width: 800, height: 400 }]]),
	);
	assert.equal(nodes[0]?.type, 'heading');
	assert.equal(nodes[0]?.type === 'heading' ? nodes[0].level : 0, 2);
	assert.notEqual(nodes[0]?.type === 'heading' ? nodes[0].id : '', nodes[1]?.type === 'heading' ? nodes[1].id : '');
	assert.equal(nodes[2]?.type, 'list');
	assert.equal(nodes[2]?.type === 'list' ? nodes[2].items.length : 0, 2);
	assert.equal(nodes[3]?.type, 'callout');
	assert.equal(nodes[3]?.type === 'callout' ? nodes[3].calloutType : '', 'warning');
	assert.equal(nodes[3]?.type === 'callout' ? nodes[3].title : '', '注意');
	assert.equal(nodes[4]?.type, 'table');
	assert.equal(nodes[4]?.type === 'table' ? nodes[4].rows.length : 0, 2);
	assert.equal(nodes[5]?.type, 'image');
	assert.ok(plainText.includes('警告文本'));
});

test('preserves Feishu image captions as accessible alt text', () => {
	const alt = 'Envoy 返回 503 时的四步排查流程：检查上游服务、路由、网络策略与日志。';
	const { nodes } = parseDocxBlocksToNodes(
		[
			{ block_id: 'root', block_type: 1, children: ['image'] },
			{ block_id: 'image', block_type: 27, image: { token: 'image-token', caption: { content: alt } } },
		],
		new Map([['image-token', { url: 'https://oss.example/diagram.png', width: 1600, height: 900 }]]),
	);
	assert.deepEqual(nodes, [{ type: 'image', url: 'https://oss.example/diagram.png', width: 1600, height: 900, alt }]);
});

test('keeps decorative or uncaptioned images as empty alt text', () => {
	const { nodes } = parseDocxBlocksToNodes(
		[
			{ block_id: 'root', block_type: 1, children: ['image'] },
			{ block_id: 'image', block_type: 27, image: { token: 'image-token', caption: { content: '  ' } } },
		],
		new Map([['image-token', { url: 'https://oss.example/decorative.png', width: 800, height: 400 }]]),
	);
	assert.equal(nodes[0]?.type, 'image');
	assert.equal(nodes[0]?.type === 'image' ? nodes[0].alt : null, '');
});

test('strictly rejects whiteboard (43), merged table cells, mention_user, feishu.cn mention_doc, and javascript: links', () => {
	assert.throws(
		() =>
			parseDocxBlocksToNodes(
				[
					{ block_id: 'r', block_type: 1, children: ['w'] },
					{ block_id: 'w', block_type: 43 },
				],
				new Map(),
			),
		/画板|43|不支持/,
	);
	assert.throws(
		() =>
			parseDocxBlocksToNodes(
				[
					{ block_id: 'r', block_type: 1, children: ['t'] },
					{
						block_id: 't',
						block_type: 31,
						table: {
							property: { row_size: 1, column_size: 2, merge_info: [{ row_span: 1, col_span: 2 }] },
						},
						children: ['c1'],
					},
					{ block_id: 'c1', block_type: 32, children: [] },
				],
				new Map(),
			),
		/合并单元格/,
	);
	assert.throws(
		() =>
			parseDocxBlocksToNodes(
				[
					{ block_id: 'r', block_type: 1, children: ['p'] },
					{ block_id: 'p', block_type: 2, text: { elements: [{ mention_user: { user_id: 'ou_123' } }] } },
				],
				new Map(),
			),
		/不支持|@/,
	);
	assert.throws(
		() =>
			parseDocxBlocksToNodes(
				[
					{ block_id: 'r', block_type: 1, children: ['p'] },
					{
						block_id: 'p',
						block_type: 2,
						text: {
							elements: [
								{ mention_doc: { url: 'https://fael3z0zfze.feishu.cn/wiki/abc', title: '内部文档' } },
							],
						},
					},
				],
				new Map(),
			),
		/飞书内部文档|不支持/,
	);
	assert.throws(
		() =>
			parseDocxBlocksToNodes(
				[
					{ block_id: 'r', block_type: 1, children: ['p'] },
					{
						block_id: 'p',
						block_type: 2,
						text: {
							elements: [
								{
									text_run: {
										content: 'click',
										text_element_style: {
											link: { url: '%6a%61%76%61%73%63%72%69%70%74%3aalert(1)' },
										},
									},
								},
							],
						},
					},
				],
				new Map(),
			),
		/协议|protocol/i,
	);
	assert.throws(
		() =>
			parseDocxBlocksToNodes(
				[
					{ block_id: 'r', block_type: 1, children: ['p', 'dangling_id'] },
					{ block_id: 'p', block_type: 2, text: { elements: [{ text_run: { content: 'ok' } }] } },
				],
				new Map(),
			),
		/dangling_id|未在文档块列表中返回/,
	);
});
