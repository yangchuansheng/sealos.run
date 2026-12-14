import { lookup as dnsLookup } from 'node:dns';
import { isIP } from 'node:net';
import { SEALOS_GLOBAL_URL, SITE_URL } from '../seo/site.ts';

export type VibegameUrlReason =
	| 'invalid_url'
	| 'insecure_protocol'
	| 'credentials_in_url'
	| 'invalid_port'
	| 'blocked_hostname'
	| 'literal_ip'
	| 'private_address'
	| 'official_origin'
	| 'network_error';

export class VibegameUrlError extends Error {
	readonly reason: VibegameUrlReason;

	constructor(reason: VibegameUrlReason, message: string) {
		super(message);
		this.name = 'VibegameUrlError';
		this.reason = reason;
	}
}

export type LookupAddress = { address: string; family: number };
export type LookupAll = (hostname: string, options: { all: true }) => Promise<LookupAddress[]>;

const defaultLookup: LookupAll = (hostname, options) =>
	new Promise((resolve, reject) => {
		dnsLookup(hostname, options, (error, addresses) => {
			if (error) reject(error);
			else resolve(addresses);
		});
	});

export async function validatePublicHttpsUrl(
	input: string,
	deps: { lookup?: LookupAll } = {},
): Promise<{ url: URL; addresses: string[] }> {
	let url: URL;
	try {
		url = new URL(input);
	} catch {
		throw new VibegameUrlError('invalid_url', 'URL is malformed');
	}

	if (url.protocol !== 'https:') {
		throw new VibegameUrlError('insecure_protocol', 'Only HTTPS URLs are allowed');
	}
	if (url.username || url.password) {
		throw new VibegameUrlError('credentials_in_url', 'URLs must not contain credentials');
	}
	if (url.port && url.port !== '443') {
		throw new VibegameUrlError('invalid_port', 'Only the default HTTPS port is allowed');
	}
	if ([SITE_URL, SEALOS_GLOBAL_URL].some((origin) => url.origin === new URL(origin).origin)) {
		throw new VibegameUrlError('official_origin', 'Official site origins cannot be embedded as games');
	}

	const hostname = url.hostname.toLowerCase();
	const unbracketed = hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname;
	if (isIP(unbracketed) !== 0) {
		throw new VibegameUrlError('literal_ip', 'Literal IP addresses are not allowed');
	}

	const normalizedHostname = unbracketed.replace(/\.+$/, '');
	if (
		!normalizedHostname ||
		normalizedHostname === 'localhost' ||
		normalizedHostname.endsWith('.localhost') ||
		normalizedHostname.endsWith('.local') ||
		normalizedHostname.endsWith('.internal')
	) {
		throw new VibegameUrlError('blocked_hostname', 'Local and internal hostnames are not allowed');
	}

	let answers: LookupAddress[];
	try {
		answers = await (deps.lookup ?? defaultLookup)(normalizedHostname, { all: true });
	} catch (error) {
		throw new VibegameUrlError('network_error', error instanceof Error ? error.message : 'DNS lookup failed');
	}

	if (!Array.isArray(answers) || answers.length === 0) {
		throw new VibegameUrlError('network_error', 'DNS lookup returned no addresses');
	}

	const addresses = answers.map((answer) => answer.address);
	for (const address of addresses) {
		const family = isIP(address);
		if (family === 0 || (family === 4 ? !isPublicIpv4(address) : !isPublicIpv6(address))) {
			throw new VibegameUrlError('private_address', `Non-public address is not allowed: ${address}`);
		}
	}

	return { url, addresses };
}

function isPublicIpv4(address: string): boolean {
	const octets = address.split('.').map(Number);
	if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
		return false;
	}
	const [a, b, c] = octets as [number, number, number, number];
	if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
	if (a === 100 && b >= 64 && b <= 127) return false;
	if (a === 169 && b === 254) return false;
	if (a === 172 && b >= 16 && b <= 31) return false;
	if (a === 192 && b === 168) return false;
	if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;
	if (a === 192 && b === 88 && c === 99) return false;
	if (a === 198 && (b === 18 || b === 19)) return false;
	if (a === 198 && b === 51 && c === 100) return false;
	if (a === 203 && b === 0 && c === 113) return false;
	return true;
}

function isPublicIpv6(address: string): boolean {
	const value = ipv6ToBigInt(address);
	if (value === null) return false;

	const first32 = value >> 96n;
	if (first32 < 0x20000000n || first32 > 0x3fffffffn) return false;
	if (first32 >= 0x20010000n && first32 <= 0x200101ffn) return false;
	if (first32 >= 0x20020000n && first32 <= 0x2002ffffn) return false;
	if (first32 === 0x20010db8n) return false;
	if (first32 >= 0x3fff0000n && first32 <= 0x3fff0fffn) return false;
	return true;
}

function ipv6ToBigInt(address: string): bigint | null {
	if (address.includes('%')) return null;
	const text = address.toLowerCase();
	const compression = text.indexOf('::');
	if (compression !== -1 && text.indexOf('::', compression + 2) !== -1) return null;

	const left = compression === -1 ? text : text.slice(0, compression);
	const right = compression === -1 ? '' : text.slice(compression + 2);
	const parseGroups = (part: string): string[] | null => {
		if (!part) return [];
		const groups = part.split(':');
		const last = groups.at(-1);
		if (last?.includes('.')) {
			const octets = last.split('.').map(Number);
			if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
				return null;
			}
			const [o0, o1, o2, o3] = octets as [number, number, number, number];
			groups.pop();
			groups.push(((o0 << 8) | o1).toString(16), ((o2 << 8) | o3).toString(16));
		}
		return groups;
	};

	const leftGroups = parseGroups(left);
	const rightGroups = parseGroups(right);
	if (!leftGroups || !rightGroups) return null;
	const missing = compression === -1 ? 0 : 8 - leftGroups.length - rightGroups.length;
	if (missing < 0) return null;
	const groups =
		compression === -1 ? leftGroups : [...leftGroups, ...Array<string>(missing).fill('0'), ...rightGroups];
	if (groups.length !== 8) return null;

	let value = 0n;
	for (const group of groups) {
		if (!/^[0-9a-f]{1,4}$/.test(group)) return null;
		value = (value << 16n) | BigInt(`0x${group}`);
	}
	return value;
}
