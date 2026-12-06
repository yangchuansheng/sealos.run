import { createHash, timingSafeEqual } from 'node:crypto';

export type DraftKeyEntry = {
	owner: string;
	token: string;
};

function sha256(text: string): Buffer {
	return createHash('sha256').update(text).digest();
}

export function parseDraftKeys(raw: string | undefined): DraftKeyEntry[] {
	if (!raw?.trim()) return [];
	const entries: DraftKeyEntry[] = [];
	for (const part of raw.split(',')) {
		const trimmed = part.trim();
		if (!trimmed) continue;
		const sep = trimmed.indexOf(':');
		if (sep <= 0 || sep === trimmed.length - 1) continue;
		const owner = trimmed.slice(0, sep).trim();
		const token = trimmed.slice(sep + 1).trim();
		if (owner && token) {
			entries.push({ owner, token });
		}
	}
	return entries;
}

export function authenticateDraftKey(
	authHeader: string | null,
	rawKeys: string | undefined,
): { ok: true; owner: string } | { ok: false; status: 401 | 503 } {
	const entries = parseDraftKeys(rawKeys);
	if (entries.length === 0) {
		return { ok: false, status: 503 };
	}
	const givenDigest = sha256(authHeader ?? '');
	let matchedOwner: string | null = null;
	for (const entry of entries) {
		const expectedDigest = sha256(`Bearer ${entry.token}`);
		if (timingSafeEqual(givenDigest, expectedDigest)) {
			matchedOwner = entry.owner;
		}
	}
	return matchedOwner ? { ok: true, owner: matchedOwner } : { ok: false, status: 401 };
}

export function authenticateBearerSecret(
	authHeader: string | null,
	secret: string | undefined,
): { ok: true } | { ok: false; status: 401 | 503 } {
	const trimmed = secret?.trim();
	if (!trimmed) {
		return { ok: false, status: 503 };
	}
	const givenDigest = sha256(authHeader ?? '');
	const expectedDigest = sha256(`Bearer ${trimmed}`);
	return timingSafeEqual(givenDigest, expectedDigest) ? { ok: true } : { ok: false, status: 401 };
}

export function isAllowedWebhookIp(ip: string | null, allowlistRaw: string | undefined): boolean {
	const trimmed = allowlistRaw?.trim();
	if (!trimmed) return true;
	if (!ip) return false;
	const allowed = new Set(
		trimmed
			.split(/[\s,]+/)
			.map((item) => item.trim())
			.filter(Boolean),
	);
	return allowed.has(ip.trim());
}

export function isAllowedBlogOrigin(
	originHeader: string | null,
	refererHeader: string | null,
	allowedOriginsRaw: string | undefined,
): boolean {
	const trimmed = allowedOriginsRaw?.trim();
	if (!trimmed) return false;
	const allowed = new Set<string>();
	for (const entry of trimmed.split(/[\s,]+/)) {
		const candidate = entry.trim();
		if (!candidate) continue;
		try {
			allowed.add(new URL(candidate).origin);
		} catch {
			// Ignore malformed entries; fail closed if none remain valid.
		}
	}
	if (allowed.size === 0) return false;

	let requestOrigin: string | null = null;
	if (originHeader?.trim()) {
		try {
			requestOrigin = new URL(originHeader.trim()).origin;
		} catch {
			return false;
		}
	} else if (refererHeader?.trim()) {
		try {
			requestOrigin = new URL(refererHeader.trim()).origin;
		} catch {
			return false;
		}
	}
	return requestOrigin !== null && allowed.has(requestOrigin);
}
