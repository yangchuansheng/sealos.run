export type H1Variant = 'h1_ctrl_a' | 'h1_exp_b';

/**
 * H1 conversion A/B experiment assignment (1:1 stratified by 28-day GSC impressions,
 * window 2026-11-26 ~ 2026-12-22, Top 20 /blog + Top 30 /products/app-store).
 * Snake-draft stratification balances impressions across `h1_exp_b` and `h1_ctrl_a`.
 */
export const H1_BLOG_VARIANTS = {
	'deepseek-peak-valley-pricing-night-batch-cost': 'h1_exp_b', // 645 imp
	'deepseek-harness-blue-whale-guide': 'h1_ctrl_a', // 365 imp
	'wechat-miniprogram-uploadfile-domain-whitelist-object-storage': 'h1_ctrl_a', // 288 imp
	'deploy-deepseek-qq-bot-astrbot-napcat': 'h1_exp_b', // 231 imp
	'wechat-miniprogram-login-code2session-token-troubleshoot': 'h1_ctrl_a', // 203 imp
	'deepseek-whale-persona-diary-template': 'h1_exp_b', // 158 imp
	'deepseek-bot-hosting-cost-comparison': 'h1_exp_b', // 114 imp
	'wechat-miniprogram-backend-https-deploy-sealos': 'h1_ctrl_a', // 107 imp
	'what-is-sealos': 'h1_ctrl_a', // 92 imp
	'new-api-deploy-tutorial': 'h1_exp_b', // 81 imp
	'github-oss-deploy-account-billing-cost': 'h1_exp_b', // 54 imp
	'astrbot-napcat-cloud-deploy-troubleshooting': 'h1_ctrl_a', // 51 imp
	'frontend-backend-split-cors-preflight-domain-setup': 'h1_ctrl_a', // 48 imp
	'ai-agent-hosting-account-billing-guide': 'h1_exp_b', // 36 imp
	'dafeiyu-cloud-hosting-scenario-deploy': 'h1_exp_b', // 34 imp
	'zeabur-shutdown-managed-platform-vs-zeabur-oss': 'h1_ctrl_a', // 32 imp
	'sealos-license-self-host-terms-and-pricing-guide': 'h1_ctrl_a', // 32 imp
	'payg-cloud-vs-monthly-ecs-cost-comparison': 'h1_exp_b', // 29 imp
	'deploy-new-api-llm-gateway-sealos': 'h1_exp_b', // 28 imp
	'zeabur-shutdown-icp-filing-deadline-timeline': 'h1_ctrl_a', // 27 imp
} as const satisfies Record<string, H1Variant>;

export const H1_APPSTORE_VARIANTS = {
	'tick-stock-panel': 'h1_exp_b', // 155 imp
	crossdesk: 'h1_ctrl_a', // 59 imp
	rustfs: 'h1_ctrl_a', // 58 imp
	caddy: 'h1_exp_b', // 56 imp
	infisical: 'h1_exp_b', // 54 imp
	immich: 'h1_ctrl_a', // 54 imp
	'music-assistant': 'h1_ctrl_a', // 52 imp
	kuboard: 'h1_exp_b', // 50 imp
	deeptutor: 'h1_exp_b', // 49 imp
	vaultwarden: 'h1_ctrl_a', // 44 imp
	pdf2zh: 'h1_ctrl_a', // 42 imp
	openobserve: 'h1_exp_b', // 40 imp
	'pi-hole': 'h1_exp_b', // 35 imp
	'gpt-load': 'h1_ctrl_a', // 34 imp
	adguardhome: 'h1_ctrl_a', // 33 imp
	stalwart: 'h1_exp_b', // 32 imp
	beszel: 'h1_exp_b', // 28 imp
	mattermost: 'h1_ctrl_a', // 28 imp
	ragflow: 'h1_ctrl_a', // 28 imp
	netbird: 'h1_exp_b', // 27 imp
	jellyfin: 'h1_exp_b', // 26 imp
	gitea: 'h1_ctrl_a', // 25 imp
	llamacpp: 'h1_exp_b', // 25 imp
	openlist: 'h1_ctrl_a', // 24 imp
	omnivore: 'h1_ctrl_a', // 23 imp
	openviking: 'h1_exp_b', // 23 imp
	ezbookkeeping: 'h1_exp_b', // 22 imp
	localstack: 'h1_ctrl_a', // 22 imp
	erpnext: 'h1_ctrl_a', // 21 imp
	photocraft: 'h1_exp_b', // 20 imp
} as const satisfies Record<string, H1Variant>;

export function getH1BlogVariant(slug: string): H1Variant | undefined {
	return Object.hasOwn(H1_BLOG_VARIANTS, slug) ? H1_BLOG_VARIANTS[slug as keyof typeof H1_BLOG_VARIANTS] : undefined;
}

export function getH1AppStoreVariant(slug: string): H1Variant | undefined {
	return Object.hasOwn(H1_APPSTORE_VARIANTS, slug)
		? H1_APPSTORE_VARIANTS[slug as keyof typeof H1_APPSTORE_VARIANTS]
		: undefined;
}

/**
 * Pick the split index (~25% into top-level blog blocks) for inserting the H1 inline card.
 * Returns null for short articles (< 4 blocks) so the card never crowds the intro.
 */
export function computeH1MidBlockIndex(totalBlocks: number): number | null {
	if (totalBlocks < 4) return null;
	return Math.max(2, Math.floor(totalBlocks * 0.25));
}
