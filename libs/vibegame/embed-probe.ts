import type { ClientRequest, IncomingMessage, RequestOptions } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { SITE_URL } from '../seo/site.ts';
import {
	type LookupAddress,
	type LookupAll,
	VibegameUrlError,
	type VibegameUrlReason,
	validatePublicHttpsUrl,
} from './url-safety.ts';

export type EmbedProbeReason =
	| VibegameUrlReason
	| 'too_many_redirects'
	| 'timeout'
	| 'network_error'
	| 'bad_status'
	| 'x_frame_options'
	| 'frame_ancestors';

export type EmbedProbeResult = {
	ok: boolean;
	status?: number;
	reason?: EmbedProbeReason;
	checkedAt: string;
};

type LookupCallback = (error: Error | null, address: string | LookupAddress[], family?: number) => void;

export type SafeLookup = (
	hostname: string,
	options: { all?: boolean; family?: number; hints?: number },
	callback: LookupCallback,
) => void;

export type SafeRequestOptions = Omit<RequestOptions, 'lookup'> & {
	lookup?: SafeLookup;
	servername?: string;
	headers?: Record<string, string>;
};

export type SafeHttpRequest = (
	url: URL,
	options: SafeRequestOptions,
	callback: (response: IncomingMessage) => void,
) => ClientRequest;

export type EmbedProbeDeps = {
	lookup?: LookupAll;
	request?: SafeHttpRequest;
	timeoutMs?: number;
	maxRedirects?: number;
	now?: () => Date;
};

class ProbeFailure extends Error {
	readonly reason: EmbedProbeReason;

	constructor(reason: EmbedProbeReason) {
		super(reason);
		this.reason = reason;
	}
}

export async function probeEmbeddability(input: string, deps: EmbedProbeDeps = {}): Promise<EmbedProbeResult> {
	const lookup = deps.lookup;
	const request = deps.request ?? (httpsRequest as unknown as SafeHttpRequest);
	const timeoutMs = deps.timeoutMs ?? 8_000;
	const maxRedirects = deps.maxRedirects ?? 3;
	const now = deps.now ?? (() => new Date());
	const officialOrigin = new URL(SITE_URL).origin;
	let current = input;
	let method: 'HEAD' | 'GET' = 'HEAD';
	let redirects = 0;

	const finish = (result: Omit<EmbedProbeResult, 'checkedAt'>): EmbedProbeResult => ({
		...result,
		checkedAt: now().toISOString(),
	});

	while (true) {
		let validated: { url: URL; addresses: string[] };
		try {
			validated = await validatePublicHttpsUrl(current, { lookup });
		} catch (error) {
			const reason = error instanceof VibegameUrlError ? error.reason : 'network_error';
			return finish({ ok: false, reason });
		}

		let response: IncomingMessage;
		try {
			response = await requestHeaders(validated.url, method, validated.addresses, request, timeoutMs);
		} catch (error) {
			return finish({ ok: false, reason: error instanceof ProbeFailure ? error.reason : 'network_error' });
		}

		const status = response.statusCode ?? 0;
		if (method === 'HEAD' && (status === 405 || status === 501)) {
			response.destroy();
			method = 'GET';
			continue;
		}

		if (status >= 200 && status < 300) {
			response.destroy();
			if (!xFrameOptionsAllows(response.headers['x-frame-options'], officialOrigin)) {
				return finish({ ok: false, reason: 'x_frame_options' });
			}
			if (!frameAncestorsAllows(response.headers['content-security-policy'], officialOrigin)) {
				return finish({ ok: false, reason: 'frame_ancestors' });
			}
			return finish({ ok: true, status });
		}

		if (status >= 300 && status < 400) {
			const location = headerValues(response.headers.location)[0];
			response.destroy();
			if (!location) return finish({ ok: false, reason: 'bad_status' });
			if (redirects >= maxRedirects) return finish({ ok: false, reason: 'too_many_redirects' });
			redirects += 1;
			try {
				current = new URL(location, validated.url).href;
			} catch {
				return finish({ ok: false, reason: 'invalid_url' });
			}
			continue;
		}

		response.destroy();
		return finish({ ok: false, reason: 'bad_status' });
	}
}

function requestHeaders(
	url: URL,
	method: 'HEAD' | 'GET',
	addresses: string[],
	request: SafeHttpRequest,
	timeoutMs: number,
): Promise<IncomingMessage> {
	const lookupAddresses: LookupAddress[] = addresses.map((address) => ({
		address,
		family: address.includes(':') ? 6 : 4,
	}));

	return new Promise((resolve, reject) => {
		let settled = false;
		const req = request(
			url,
			{
				method,
				agent: false,
				servername: url.hostname,
				headers: { host: url.host, accept: '*/*' },
				lookup: pinnedLookup(url.hostname, lookupAddresses),
			},
			(response) => {
				if (settled) {
					response.destroy();
					return;
				}
				settled = true;
				req.setTimeout(0);
				resolve(response);
			},
		);

		req.on('error', (error) => {
			if (settled) return;
			settled = true;
			reject(error);
		});
		req.setTimeout(timeoutMs, () => {
			if (settled) return;
			settled = true;
			req.destroy();
			reject(new ProbeFailure('timeout'));
		});
		req.end();
	});
}

function pinnedLookup(expectedHostname: string, addresses: LookupAddress[]): SafeLookup {
	return (hostname, options, callback) => {
		if (hostname.toLowerCase() !== expectedHostname.toLowerCase()) {
			callback(new Error('lookup hostname does not match the validated host'), '');
			return;
		}
		if (options.all) callback(null, addresses);
		else {
			const first = addresses[0];
			if (!first) callback(new Error('no validated addresses'), '');
			else callback(null, first.address, first.family);
		}
	};
}

function headerValues(value: string | string[] | undefined): string[] {
	if (Array.isArray(value)) return value;
	return value === undefined ? [] : [value];
}

function xFrameOptionsAllows(value: string | string[] | undefined, officialOrigin: string): boolean {
	const values = headerValues(value);
	if (values.length === 0) return true;
	return values.every((header) => {
		const match = /^ALLOW-FROM\s+(.+)$/i.exec(header.trim());
		if (!match?.[1]) return false;
		try {
			return new URL(match[1]).origin === officialOrigin;
		} catch {
			return false;
		}
	});
}

function frameAncestorsAllows(value: string | string[] | undefined, officialOrigin: string): boolean {
	for (const header of headerValues(value)) {
		for (const policy of header.split(',')) {
			for (const directive of policy.split(';')) {
				const [name, ...sources] = directive.trim().split(/\s+/);
				if (name?.toLowerCase() === 'frame-ancestors' && !sourcesAllow(sources, officialOrigin)) {
					return false;
				}
			}
		}
	}
	return true;
}

function sourcesAllow(sources: string[], officialOrigin: string): boolean {
	if (sources.length === 0) return false;
	return sources.some((source) => {
		if (source === '*' || source === 'https:') return true;
		if (source.startsWith("'")) return false;
		try {
			const url = new URL(source.includes('://') ? source : `https://${source}`);
			return url.origin === officialOrigin;
		} catch {
			return false;
		}
	});
}
