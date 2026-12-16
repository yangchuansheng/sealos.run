import { isVibegameEnabled } from './config.ts';

type Env = Record<string, string | undefined>;

function normalizePathname(pathname: string): string {
	let decoded = pathname;
	try {
		decoded = decodeURIComponent(pathname);
	} catch {
		// Malformed escapes stay literal and cannot match a Vibe Game route.
	}
	// Next's router normalizes decoded ASCII controls/whitespace and backslash separators.
	const withoutAsciiNoise = Array.from(decoded, (character) => {
		const code = character.codePointAt(0) ?? 0;
		return code <= 0x20 || code === 0x7f ? '' : character;
	}).join('');
	const normalized = withoutAsciiNoise.replace(/\\/gu, '/').replace(/\/{2,}/gu, '/');
	return normalized.length > 1 ? normalized.replace(/\/+$/u, '') : normalized;
}

function isVibegamePath(pathname: string): boolean {
	const normalized = normalizePathname(pathname);
	const withoutZhPrefix = normalized === '/zh' || normalized.startsWith('/zh/') ? normalized.slice(3) : normalized;
	return (
		withoutZhPrefix === '/vibegame' ||
		withoutZhPrefix.startsWith('/vibegame/') ||
		normalized === '/api/vibegame' ||
		normalized.startsWith('/api/vibegame/')
	);
}

export function createVibegameKillSwitchResponse(pathname: string, env: Env = process.env): Response | null {
	if (isVibegameEnabled(env) || !isVibegamePath(pathname)) {
		return null;
	}
	return new Response(null, {
		status: 404,
		headers: { 'Cache-Control': 'no-store' },
	});
}
