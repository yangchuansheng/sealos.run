import assert from 'node:assert/strict';
import test from 'node:test';
import {
	AIPROXY_INITIAL_VISIBLE_ROWS,
	AIPROXY_LOAD_MORE_STEP,
	getAiproxyCapabilityLabel,
	getAiproxyModelTypeLabel,
	getAiproxyOwnerLabel,
	packAiproxyModels,
	sliceVisibleModels,
	toAiproxyModelListItem,
	unpackAiproxyModels,
} from './projection.ts';
import type { AiproxyModel } from './types.ts';

function makeModel(overrides: Partial<AiproxyModel> = {}): AiproxyModel {
	return {
		slug: 'deepseek-r1',
		name: 'deepseek-r1',
		ownerKey: 'deepseek',
		ownerLabel: 'DeepSeek',
		type: 'chat-completion',
		typeLabel: '聊天补全',
		contextSize: 65536,
		maxOutputTokens: 8192,
		maxInputTokens: 57344,
		rpm: 600,
		inputPrice: 0.004,
		outputPrice: 0.016,
		capabilities: ['tool_choice', 'coder'],
		capabilityLabels: ['工具调用', '代码编写'],
		...overrides,
	};
}

test('toAiproxyModelListItem strips redundant labels and maxInputTokens and omits undefined optionals', () => {
	const full = makeModel();
	const compact = toAiproxyModelListItem(full);

	assert.deepEqual(compact, {
		slug: 'deepseek-r1',
		name: 'deepseek-r1',
		ownerKey: 'deepseek',
		type: 'chat-completion',
		contextSize: 65536,
		maxOutputTokens: 8192,
		rpm: 600,
		inputPrice: 0.004,
		outputPrice: 0.016,
		capabilities: ['tool_choice', 'coder'],
	});
	assert.equal('ownerLabel' in compact, false);
	assert.equal('typeLabel' in compact, false);
	assert.equal('capabilityLabels' in compact, false);
	assert.equal('maxInputTokens' in compact, false);

	const minimal = toAiproxyModelListItem(
		makeModel({ contextSize: undefined, maxOutputTokens: undefined, capabilities: [] }),
	);
	assert.equal('contextSize' in minimal, false);
	assert.equal('maxOutputTokens' in minimal, false);
});

test('label resolvers map known keys and preserve unknown ownerKey without crashing', () => {
	assert.equal(getAiproxyOwnerLabel('deepseek'), 'DeepSeek');
	assert.equal(getAiproxyOwnerLabel('custom-vendor'), 'custom-vendor');
	assert.equal(getAiproxyModelTypeLabel('chat-completion'), '聊天补全');
	assert.equal(getAiproxyCapabilityLabel('tool_choice'), '工具调用');
});

test('sliceVisibleModels enforces initial SSR row budget and computes next load-more batch', () => {
	const all = Array.from({ length: 250 }, (_, index) => index + 1);

	const initial = sliceVisibleModels(all, AIPROXY_INITIAL_VISIBLE_ROWS);
	assert.equal(AIPROXY_INITIAL_VISIBLE_ROWS, 10);
	assert.equal(initial.items.length, 10);
	assert.equal(initial.remainingCount, 240);
	assert.equal(initial.nextBatchSize, AIPROXY_LOAD_MORE_STEP);

	const nearEnd = sliceVisibleModels(all, 235);
	assert.equal(nearEnd.items.length, 235);
	assert.equal(nearEnd.remainingCount, 15);
	assert.equal(nearEnd.nextBatchSize, 15);

	const complete = sliceVisibleModels(all, 300);
	assert.equal(complete.items.length, 250);
	assert.equal(complete.remainingCount, 0);
	assert.equal(complete.nextBatchSize, 0);
});

test('packAiproxyModels and unpackAiproxyModels round-trip cleanly and cut RSC payload size', () => {
	const models = [
		makeModel(),
		makeModel({
			slug: 'minimal-model',
			name: 'minimal-model',
			contextSize: undefined,
			maxOutputTokens: undefined,
			capabilities: [],
			capabilityLabels: [],
		}),
	];
	const packed = packAiproxyModels(models);
	const unpacked = unpackAiproxyModels(packed);

	assert.deepEqual(unpacked, models.map(toAiproxyModelListItem));

	const objectBytes = Buffer.byteLength(JSON.stringify(models.map(toAiproxyModelListItem)));
	const tupleBytes = Buffer.byteLength(JSON.stringify(packed));
	assert.ok(
		tupleBytes < objectBytes * 0.65,
		`expected packed tuples (${tupleBytes}B) < 65% of objects (${objectBytes}B)`,
	);
});
