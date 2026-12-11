import { isPlausibleInviteCode } from '@/app/[locale]/(invite)/invite/[code]/utils/invite.config';
import { ASTRBOT_BASIC_BJA_ESTIMATED_MONTHLY } from '@/libs/pricing/deepseek-harness';
import { HUB_CANONICAL_URL } from '@/libs/seo/deepseek-harness';

export function parseValidInviteCode(raw: string | string[] | undefined): string | null {
	const candidate = Array.isArray(raw) ? raw[0] : raw;
	if (typeof candidate !== 'string') {
		return null;
	}
	const trimmed = candidate.trim();
	return isPlausibleInviteCode(trimmed) ? trimmed : null;
}

export function buildInviteHandoffHref(raw: string | string[] | undefined): string | null {
	const validCode = parseValidInviteCode(raw);
	return validCode ? `/invite/${encodeURIComponent(validCode)}` : null;
}

export function buildShareCopyPayload(raw: string | string[] | undefined): string {
	const validCode = parseValidInviteCode(raw);
	const targetUrl = validCode ? `${HUB_CANONICAL_URL}?invite=${encodeURIComponent(validCode)}` : HUB_CANONICAL_URL;

	return [
		`Sealos 云端养大肥鱼一键部署入口：${targetUrl}`,
		'电脑端（macOS / Windows）打开后：',
		'1. 下载并登录 Sealos，首次下载登录并完成实名，赠 ¥10 余额（邀好友完成首登实名，双方各再得 ¥5 邀请奖励）；',
		`2. 模板一键部署 AstrBot（${ASTRBOT_BASIC_BJA_ESTIMATED_MONTHLY}）、DeepSeek Harness 或 MaiBot；`,
		'3. 让内置 Agent 帮你接 QQ、装插件与挂记忆库，关机 24 小时在线。',
	].join('\n');
}
