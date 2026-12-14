export type ClientHashInput = {
	userAgent: string;
	language: string;
	platform: string;
	timezone: string;
	screen: { width: number; height: number };
	colorDepth: number;
	hardwareConcurrency: number;
};

export function collectClientHashInput(): ClientHashInput {
	const browser = globalThis.navigator;
	const screen = globalThis.screen;
	const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
	if (!browser || !screen || !timezone) throw new Error('Client hash features are unavailable');
	return {
		userAgent: browser.userAgent,
		language: browser.language,
		platform: browser.platform,
		timezone,
		screen: { width: screen.width, height: screen.height },
		colorDepth: screen.colorDepth,
		hardwareConcurrency: browser.hardwareConcurrency,
	};
}

export async function buildClientHash(input: ClientHashInput = collectClientHashInput()): Promise<string> {
	if (!globalThis.crypto?.subtle) throw new Error('Web Crypto is unavailable');
	const bytes = new TextEncoder().encode(JSON.stringify(input));
	const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
	return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
