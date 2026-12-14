import type { VibegameConfig } from './config.ts';
import { callVibegameApi, getVibegameTenantToken } from './source-table.ts';
import type { Queryable } from './store.ts';

export async function lastDeliveredVibegameAlert(db: Queryable): Promise<string> {
	const { rows } = await db.query('select alert_key from vibegame_sync_state where id');
	return String(rows[0]?.['alert_key'] ?? 'ok');
}

export async function recordDeliveredVibegameAlert(db: Queryable, key: string): Promise<void> {
	await db.query(
		`insert into vibegame_sync_state (id, alert_key) values (true, $1)
		on conflict (id) do update set alert_key = excluded.alert_key, updated_at = now()`,
		[key],
	);
}

export async function sendVibegameAlert(
	config: Pick<VibegameConfig, 'feishu' | 'alertChatId'>,
	text: string,
): Promise<void> {
	if (!config.alertChatId) return;
	const token = await getVibegameTenantToken(config.feishu);
	await callVibegameApi('/im/v1/messages?receive_id_type=chat_id', {
		method: 'POST',
		headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
		body: JSON.stringify({
			receive_id: config.alertChatId,
			msg_type: 'text',
			content: JSON.stringify({ text }),
		}),
	});
}
