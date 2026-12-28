import assert from 'node:assert/strict';
import test from 'node:test';
import { readFeishuAlertConfig, sendFeishuTextAlert } from './feishu-alert.ts';

test('readFeishuAlertConfig returns null when any required variable is missing or blank', () => {
	assert.equal(readFeishuAlertConfig({}), null);
	assert.equal(readFeishuAlertConfig({ FEISHU_APP_ID: 'id', FEISHU_APP_SECRET: 'secret' }), null, 'missing chat id');
	assert.equal(
		readFeishuAlertConfig({ FEISHU_APP_SECRET: 'secret', BLOG_ALERT_CHAT_ID: 'chat' }),
		null,
		'missing app id',
	);
	assert.equal(
		readFeishuAlertConfig({ FEISHU_APP_ID: 'id', BLOG_ALERT_CHAT_ID: 'chat' }),
		null,
		'missing app secret',
	);
	assert.equal(
		readFeishuAlertConfig({ FEISHU_APP_ID: '  ', FEISHU_APP_SECRET: 'secret', BLOG_ALERT_CHAT_ID: 'chat' }),
		null,
		'blank app id',
	);
	assert.equal(
		readFeishuAlertConfig({ FEISHU_APP_ID: 'id', FEISHU_APP_SECRET: '   ', BLOG_ALERT_CHAT_ID: 'chat' }),
		null,
		'blank app secret',
	);
	assert.equal(
		readFeishuAlertConfig({ FEISHU_APP_ID: 'id', FEISHU_APP_SECRET: 'secret', BLOG_ALERT_CHAT_ID: '' }),
		null,
		'blank chat id',
	);
});

test('readFeishuAlertConfig trims values and honours a custom chat id env name', () => {
	assert.deepEqual(
		readFeishuAlertConfig({ FEISHU_APP_ID: ' id ', FEISHU_APP_SECRET: 'sec ', BLOG_ALERT_CHAT_ID: ' chat ' }),
		{
			appId: 'id',
			appSecret: 'sec',
			chatId: 'chat',
		},
	);
	assert.deepEqual(
		readFeishuAlertConfig({ FEISHU_APP_ID: 'id', FEISHU_APP_SECRET: 'sec', CUSTOM_CHAT: 'cid' }, 'CUSTOM_CHAT'),
		{ appId: 'id', appSecret: 'sec', chatId: 'cid' },
	);
});

test('readFeishuAlertConfig ignores BLOG_FEISHU_APP_ID/SECRET when FEISHU_APP_ID is absent', () => {
	assert.equal(
		readFeishuAlertConfig({
			BLOG_FEISHU_APP_ID: 'blog-id',
			BLOG_FEISHU_APP_SECRET: 'blog-secret',
			BLOG_ALERT_CHAT_ID: 'chat',
		}),
		null,
	);
});

type FetchCall = { url: string; init: RequestInit };

function createFakeFetch(responses: Array<{ status?: number; body: unknown }>) {
	const calls: FetchCall[] = [];
	const fetchImpl = async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
		calls.push({ url: String(url), init: init ?? {} });
		const response = responses[calls.length - 1];
		if (!response) {
			throw new Error(`unexpected fetch #${calls.length}`);
		}
		return new Response(JSON.stringify(response.body), {
			status: response.status ?? 200,
			headers: { 'content-type': 'application/json' },
		});
	};
	return { calls, fetchImpl };
}

test('sendFeishuTextAlert fetches a tenant token then posts a text message to the chat', async () => {
	const { calls, fetchImpl } = createFakeFetch([
		{ body: { code: 0, tenant_access_token: 'tkn_abc123' } },
		{ body: { code: 0 } },
	]);

	const config = { appId: 'app-1', appSecret: 'sec-1', chatId: 'chat-9' };
	await sendFeishuTextAlert(config, 'alert text', fetchImpl);

	assert.equal(calls.length, 2);
	assert.equal(calls[0]?.url, 'https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal');
	const tokenBody = JSON.parse(String(calls[0]?.init.body));
	assert.deepEqual(tokenBody, { app_id: 'app-1', app_secret: 'sec-1' });
	assert.equal(calls[0]?.init.method, 'POST');

	assert.equal(calls[1]?.url, 'https://open.feishu.cn/open-apis/im/v1/messages?receive_id_type=chat_id');
	const messageInit = calls[1]?.init;
	assert.equal((messageInit?.headers as Record<string, string>)['authorization'], 'Bearer tkn_abc123');
	const messageBody = JSON.parse(String(messageInit?.body));
	assert.equal(messageBody.receive_id, 'chat-9');
	assert.equal(messageBody.msg_type, 'text');
	assert.deepEqual(JSON.parse(messageBody.content), { text: 'alert text' });
});

test('sendFeishuTextAlert rejects without leaking the secret or token when Feishu returns an error code', async () => {
	const { fetchImpl } = createFakeFetch([
		{ body: { code: 230002, msg: 'app not in chat' } },
		{ body: { code: 230002 } },
	]);

	const config = { appId: 'app-1', appSecret: 'topsecret', chatId: 'chat-9' };
	await assert.rejects(
		() => sendFeishuTextAlert(config, 'alert', fetchImpl),
		(error: Error) => {
			assert.match(error.message, /飞书 tenant token 获取失败/);
			assert.equal(error.message.includes('topsecret'), false);
			assert.equal(error.message.includes('tkn_abc123'), false);
			return true;
		},
	);
});

test('sendFeishuTextAlert rejects when the message send call returns a non-zero code', async () => {
	const { fetchImpl } = createFakeFetch([
		{ body: { code: 0, tenant_access_token: 'tok' } },
		{ status: 400, body: { code: 99991668 } },
	]);

	await assert.rejects(
		() => sendFeishuTextAlert({ appId: 'a', appSecret: 's', chatId: 'c' }, 'alert', fetchImpl),
		/飞书群告警发送失败/,
	);
});

test('sendFeishuTextAlert rejects when the tenant token response is malformed', async () => {
	const { fetchImpl } = createFakeFetch([{ body: { code: 0, tenant_access_token: '' } }]);
	await assert.rejects(
		() => sendFeishuTextAlert({ appId: 'a', appSecret: 's', chatId: 'c' }, 'alert', fetchImpl),
		/飞书 tenant token 获取失败/,
	);
});
