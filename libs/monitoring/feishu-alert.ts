const TENANT_TOKEN_ENDPOINT = 'https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal';
const MESSAGE_ENDPOINT = 'https://open.feishu.cn/open-apis/im/v1/messages?receive_id_type=chat_id';

export type FeishuAlertConfig = { appId: string; appSecret: string; chatId: string };

export function readFeishuAlertConfig(
	env: Record<string, string | undefined> = process.env,
	chatIdEnv = 'BLOG_ALERT_CHAT_ID',
): FeishuAlertConfig | null {
	const appId = env['FEISHU_APP_ID']?.trim();
	const appSecret = env['FEISHU_APP_SECRET']?.trim();
	const chatId = env[chatIdEnv]?.trim();
	if (!appId || !appSecret || !chatId) {
		return null;
	}
	return { appId, appSecret, chatId };
}

export async function sendFeishuTextAlert(
	config: FeishuAlertConfig,
	text: string,
	fetchImpl: typeof fetch = fetch,
): Promise<void> {
	const tokenResponse = await fetchImpl(TENANT_TOKEN_ENDPOINT, {
		method: 'POST',
		cache: 'no-store',
		redirect: 'error',
		headers: { 'content-type': 'application/json; charset=utf-8' },
		body: JSON.stringify({ app_id: config.appId, app_secret: config.appSecret }),
		signal: AbortSignal.timeout(10_000),
	});
	const tokenBody: unknown = await tokenResponse.json();
	const token =
		typeof tokenBody === 'object' && tokenBody !== null
			? (tokenBody as { code?: unknown; tenant_access_token?: unknown })
			: undefined;
	if (token?.code !== 0 || typeof token.tenant_access_token !== 'string' || token.tenant_access_token.length === 0) {
		throw new Error(`飞书 tenant token 获取失败（code ${String(token?.code ?? 'unknown')}）`);
	}

	const messageResponse = await fetchImpl(MESSAGE_ENDPOINT, {
		method: 'POST',
		cache: 'no-store',
		redirect: 'error',
		headers: {
			'content-type': 'application/json; charset=utf-8',
			authorization: `Bearer ${token.tenant_access_token}`,
		},
		body: JSON.stringify({
			receive_id: config.chatId,
			msg_type: 'text',
			content: JSON.stringify({ text }),
		}),
		signal: AbortSignal.timeout(10_000),
	});
	const messageBody: unknown = await messageResponse.json();
	const messageCode =
		typeof messageBody === 'object' && messageBody !== null ? (messageBody as { code?: unknown }).code : undefined;
	if (messageCode !== 0) {
		throw new Error(
			`飞书群告警发送失败（HTTP ${messageResponse.status}, code ${String(messageCode ?? 'unknown')}）`,
		);
	}
}
