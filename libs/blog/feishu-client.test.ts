import assert from 'node:assert/strict';
import test from 'node:test';
import { FeishuBlogClient, MAX_MEDIA_BYTES } from './feishu-client.ts';

const cfg = {
	appId: 'cli_test',
	appSecret: 'sec_test',
	wikiSpaceId: '7715293433165777940',
	archiveNodeToken: 'wikcnArchive',
	baseToken: 'bascnTest',
	tableId: 'tblTest',
};

test('getTenantToken caches token and refreshes 5 minutes before expiry', async () => {
	let nowMs = 1_000_000;
	let tokenCalls = 0;
	const client = new FeishuBlogClient(cfg, {
		now: () => nowMs,
		sleep: async () => {},
		fetch: async () => {
			tokenCalls += 1;
			return Response.json({ code: 0, tenant_access_token: `tok_${tokenCalls}`, expire: 7200 });
		},
	});
	assert.equal(await client.getTenantToken(), 'tok_1');
	nowMs += 3_600_000;
	assert.equal(await client.getTenantToken(), 'tok_1');
	nowMs += 3_400_000; // within 5 min of 7200s expiry
	assert.equal(await client.getTenantToken(), 'tok_2');
	assert.equal(tokenCalls, 2);
});

test('batchUpdateBitableRecords retries 1254291 write conflict up to maxRetries and succeeds', async () => {
	let writeAttempts = 0;
	const client = new FeishuBlogClient(cfg, {
		sleep: async () => {},
		fetch: async (input) => {
			const url = String(input);
			if (url.includes('tenant_access_token')) {
				return Response.json({ code: 0, tenant_access_token: 'tok', expire: 7200 });
			}
			writeAttempts += 1;
			if (writeAttempts < 3) {
				return Response.json({ code: 1254291, msg: 'Write conflict' }, { status: 400 });
			}
			return Response.json({ code: 0, data: { records: [] } });
		},
	});
	await client.batchUpdateBitableRecords([{ record_id: 'rec1', fields: { 浏览量: 10 } }], 3);
	assert.equal(writeAttempts, 3);
});

test('downloadMedia aborts streaming response exceeding 20 MB cap', async () => {
	const chunk = new Uint8Array(1024 * 1024);
	let emitted = 0;
	const stream = new ReadableStream<Uint8Array>({
		pull(controller) {
			if (emitted > 25) {
				controller.close();
				return;
			}
			emitted += 1;
			controller.enqueue(chunk);
		},
	});
	const client = new FeishuBlogClient(cfg, {
		sleep: async () => {},
		fetch: async (input) => {
			if (String(input).includes('tenant_access_token')) {
				return Response.json({ code: 0, tenant_access_token: 'tok', expire: 7200 });
			}
			return new Response(stream, { status: 200, headers: { 'content-type': 'image/png' } });
		},
	});
	await assert.rejects(() => client.downloadMedia('file_too_big'), /20\s*MB/);
	assert.ok(emitted <= Math.ceil(MAX_MEDIA_BYTES / chunk.byteLength) + 2);
});

test('appendDocxDescendants batches top-level subtrees under 1000 blocks and merges block_id_relations', async () => {
	const batchSizes: number[] = [];
	const sleeps: number[] = [];
	const childrenId: string[] = [];
	const descendants: Record<string, unknown>[] = [];
	for (let i = 0; i < 1200; i++) {
		const id = `b_${i}`;
		childrenId.push(id);
		descendants.push({ block_id: id, block_type: 2, text: { elements: [{ text_run: { content: `p${i}` } }] } });
	}
	const client = new FeishuBlogClient(cfg, {
		sleep: async (ms) => {
			sleeps.push(ms);
		},
		fetch: async (input, init) => {
			if (String(input).includes('tenant_access_token')) {
				return Response.json({ code: 0, tenant_access_token: 'tok', expire: 7200 });
			}
			const body = JSON.parse(String(init?.body ?? '{}')) as {
				children_id: string[];
				descendants: Array<{ block_id: string }>;
			};
			batchSizes.push(body.descendants.length);
			return Response.json({
				code: 0,
				data: {
					block_id_relations: body.descendants.map((b) => ({
						temporary_block_id: b.block_id,
						block_id: `real_${b.block_id}`,
					})),
				},
			});
		},
	});
	const map = await client.appendDocxDescendants('doc_1', childrenId, descendants);
	assert.equal(batchSizes.length, 2);
	assert.ok(batchSizes.every((size) => size <= 1000));
	assert.equal(map['b_0'], 'real_b_0');
	assert.equal(map['b_1199'], 'real_b_1199');
	assert.equal(sleeps.length, 1);
	assert.ok((sleeps[0] ?? 0) >= 500);
});

test('retries transient Feishu 429/99991400, 5xx, and timeout errors on idempotent calls and downloadMedia without retrying 403', async () => {
	let revCalls = 0;
	let mediaCalls = 0;
	let forbiddenCalls = 0;
	const sleeps: number[] = [];

	const client = new FeishuBlogClient(cfg, {
		sleep: async (ms) => {
			sleeps.push(ms);
		},
		random: () => 0,
		fetch: async (input) => {
			const url = String(input);
			if (url.includes('tenant_access_token')) {
				return Response.json({ code: 0, tenant_access_token: 'tok', expire: 7200 });
			}
			if (url.includes('/documents/doc_retry')) {
				revCalls += 1;
				if (revCalls === 1) {
					return Response.json({ code: 99991400, msg: 'frequency limit' }, { status: 429 });
				}
				if (revCalls === 2) {
					return new Response('Bad Gateway', { status: 502 });
				}
				return Response.json({ code: 0, data: { document: { revision_id: 42 } } });
			}
			if (url.includes('/medias/tok_media/download')) {
				mediaCalls += 1;
				if (mediaCalls === 1) {
					throw new DOMException('timed out', 'TimeoutError');
				}
				if (mediaCalls === 2) {
					return new Response('rate limited', { status: 429 });
				}
				return new Response(new Uint8Array([1, 2, 3]), {
					status: 200,
					headers: { 'content-type': 'image/png' },
				});
			}
			if (url.includes('/documents/doc_403')) {
				forbiddenCalls += 1;
				return Response.json({ code: 99991403, msg: 'forbidden' }, { status: 403 });
			}
			throw new Error(`unexpected url: ${url}`);
		},
	});

	assert.equal(await client.getDocRevision('doc_retry'), 42);
	assert.equal(revCalls, 3);

	const media = await client.downloadMedia('tok_media');
	assert.deepEqual(Array.from(media.buffer), [1, 2, 3]);
	assert.equal(mediaCalls, 3);

	await assert.rejects(() => client.getDocRevision('doc_403'), /99991403/);
	assert.equal(forbiddenCalls, 1);
	assert.equal(sleeps.length, 4);
});

test('listAllBitableRecords and listAllDocxBlocks fail closed on truncated pagination', async () => {
	const makeClient = (handler: (url: string) => Response) =>
		new FeishuBlogClient(cfg, {
			sleep: async () => {},
			fetch: async (input) => {
				const url = String(input);
				if (url.includes('tenant_access_token')) {
					return Response.json({ code: 0, tenant_access_token: 'tok', expire: 7200 });
				}
				return handler(url);
			},
		});

	// has_more=true without page_token must throw instead of silently breaking
	const missingTokenClient = makeClient(() =>
		Response.json({
			code: 0,
			data: { items: [{ record_id: 'rec_1', fields: {} }], has_more: true },
		}),
	);
	await assert.rejects(() => missingTokenClient.listAllBitableRecords(), /page_token|分页/);

	// total > collected items must throw instead of silently returning truncated list
	const shortTotalClient = makeClient(() =>
		Response.json({
			code: 0,
			data: { items: [{ record_id: 'rec_1', fields: {} }], has_more: false, total: 5 },
		}),
	);
	await assert.rejects(() => shortTotalClient.listAllBitableRecords(), /total|不完整/);

	// listAllDocxBlocks has_more=true without page_token must throw
	const truncatedDocxClient = makeClient(() =>
		Response.json({
			code: 0,
			data: { items: [{ block_id: 'root', block_type: 1 }], has_more: true },
		}),
	);
	await assert.rejects(() => truncatedDocxClient.listAllDocxBlocks('doc_1'), /page_token|分页/);
});

test('concurrent getTenantToken calls coalesce into a single token POST', async () => {
	let tokenCalls = 0;
	const client = new FeishuBlogClient(cfg, {
		sleep: async () => {},
		fetch: async () => {
			tokenCalls += 1;
			await new Promise((resolve) => setTimeout(resolve, 5));
			return Response.json({ code: 0, tenant_access_token: `tok_${tokenCalls}`, expire: 7200 });
		},
	});
	const [a, b, c] = await Promise.all([client.getTenantToken(), client.getTenantToken(), client.getTenantToken()]);
	assert.equal(tokenCalls, 1);
	assert.equal(a, 'tok_1');
	assert.equal(b, 'tok_1');
	assert.equal(c, 'tok_1');
});

test('requestJson reuses the cached token across retries and retries body-read failures on idempotent GETs', async () => {
	let tokenCalls = 0;
	let docCalls = 0;
	const sleeps: number[] = [];
	const client = new FeishuBlogClient(cfg, {
		sleep: async (ms) => {
			sleeps.push(ms);
		},
		random: () => 0,
		fetch: async (input) => {
			const url = String(input);
			if (url.includes('tenant_access_token')) {
				tokenCalls += 1;
				return Response.json({ code: 0, tenant_access_token: 'tok', expire: 7200 });
			}
			docCalls += 1;
			if (docCalls === 1) {
				// 200 headers arrive, then the body read fails mid-stream.
				return new Response(
					new ReadableStream<Uint8Array>({
						start(controller) {
							controller.enqueue(new Uint8Array([123]));
							setTimeout(() => {
								controller.error(new Error('connection reset while reading body'));
							}, 1);
						},
					}),
					{ status: 200, headers: { 'content-type': 'application/json' } },
				);
			}
			return Response.json({ code: 0, data: { document: { revision_id: 9 } } });
		},
	});

	assert.equal(await client.getDocRevision('doc_retry'), 9);
	assert.equal(docCalls, 2);
	assert.equal(tokenCalls, 1, 'retry must reuse the cached token instead of re-entering token retries');
	assert.equal(sleeps.length, 1);
});
