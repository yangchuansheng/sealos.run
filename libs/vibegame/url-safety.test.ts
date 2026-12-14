import assert from 'node:assert/strict';
import test from 'node:test';
import { type LookupAll, type VibegameUrlError, validatePublicHttpsUrl } from './url-safety.ts';

const ipv4 = (...octets: number[]) => octets.join('.');
const publicIpv4 = ipv4(93, 184, 216, 34);
const publicIpv4Alt = ipv4(93, 184, 216, 35);
const loopbackIpv4 = ipv4(127, 0, 0, 1);
const privateIpv4 = ipv4(10, 0, 0, 1);
const linkLocalIpv4 = ipv4(169, 254, 169, 254);
const cgnatIpv4 = ipv4(100, 64, 0, 1);
const private172Ipv4 = ipv4(172, 16, 0, 1);
const private192Ipv4 = ipv4(192, 168, 1, 1);
const multicastIpv4 = ipv4(224, 0, 0, 1);
const reservedIpv4 = ipv4(240, 0, 0, 1);
const documentationIpv4 = ipv4(192, 0, 2, 1);
const benchmarkIpv4 = ipv4(198, 18, 0, 1);
const documentation198Ipv4 = ipv4(198, 51, 100, 1);
const documentation203Ipv4 = ipv4(203, 0, 113, 1);
const literalIpv6 = ['2001', 'db8', '0', '0', '0', '0', '0', '1'].join(':');
const mappedLoopbackIpv6 = `::ffff:${loopbackIpv4}`;
const mappedPrivateIpv6 = `::ffff:${privateIpv4}`;
const fixturePassword = ['fixture', 'password'].join('-');

function lookupReturning(...addresses: string[]): LookupAll {
	return async (_hostname, options) => {
		assert.equal(options.all, true);
		return addresses.map((address) => ({ address, family: address.includes(':') ? 6 : 4 }));
	};
}

async function reasonOf(input: string, lookup: LookupAll): Promise<string> {
	try {
		await validatePublicHttpsUrl(input, { lookup });
	} catch (error) {
		assert.equal((error as Error).name, 'VibegameUrlError');
		return (error as VibegameUrlError).reason;
	}
	assert.fail(`expected ${input} to be rejected`);
}

test('accepts a public HTTPS URL and returns every resolved address', async () => {
	const result = await validatePublicHttpsUrl('https://Game.example/path?q=1', {
		lookup: lookupReturning(publicIpv4, publicIpv4Alt),
	});
	assert.equal(result.url.href, 'https://game.example/path?q=1');
	assert.deepEqual(result.addresses, [publicIpv4, publicIpv4Alt]);
});

test('rejects malformed URLs and non-HTTPS schemes', async () => {
	const lookup = lookupReturning(publicIpv4);
	assert.equal(await reasonOf('not a url', lookup), 'invalid_url');
	assert.equal(await reasonOf('http://game.example/', lookup), 'insecure_protocol');
	assert.equal(await reasonOf('javascript:alert(1)', lookup), 'insecure_protocol');
});

test('rejects credentials and non-default ports', async () => {
	const lookup = lookupReturning(publicIpv4);
	assert.equal(await reasonOf(`https://user:${fixturePassword}@game.example/`, lookup), 'credentials_in_url');
	assert.equal(await reasonOf('https://game.example:8443/', lookup), 'invalid_port');
});

test('blocks local and internal hostnames before DNS lookup', async () => {
	let calls = 0;
	const lookup: LookupAll = async () => {
		calls += 1;
		return [{ address: publicIpv4, family: 4 }];
	};
	for (const host of ['localhost', 'game.local', 'game.internal', 'game.localhost']) {
		assert.equal(await reasonOf(`https://${host}/`, lookup), 'blocked_hostname');
	}
	assert.equal(calls, 0);
});

test('rejects literal IPv4 and IPv6 hosts even when they look public', async () => {
	const lookup = lookupReturning(publicIpv4);
	assert.equal(await reasonOf(`https://${publicIpv4}/`, lookup), 'literal_ip');
	assert.equal(await reasonOf(`https://[${literalIpv6}]/`, lookup), 'literal_ip');
});

test('rejects official same-origin games before DNS or HTTP requests', async () => {
	const lookup: LookupAll = async () => {
		assert.fail('official origins must be rejected before DNS');
	};
	for (const origin of ['https://sealos.cn', 'https://sealos.io']) {
		assert.equal(await reasonOf(`${origin}/vibegame/rec1`, lookup), 'official_origin');
		assert.equal(await reasonOf(`${origin}/api/vibegame/games`, lookup), 'official_origin');
	}
});

test('rejects private, loopback, link-local, CGNAT, multicast, and documentation addresses', async () => {
	for (const address of [
		privateIpv4,
		loopbackIpv4,
		linkLocalIpv4,
		cgnatIpv4,
		private172Ipv4,
		private192Ipv4,
		multicastIpv4,
		reservedIpv4,
		documentationIpv4,
		benchmarkIpv4,
		documentation198Ipv4,
		documentation203Ipv4,
		'::1',
		'::',
		'fc00::1',
		'fe80::1',
		'ff02::1',
		literalIpv6,
		mappedLoopbackIpv6,
		mappedPrivateIpv6,
	]) {
		assert.equal(await reasonOf('https://game.example/', lookupReturning(address)), 'private_address', address);
	}
});

test('rejects a DNS answer set containing any non-public address', async () => {
	assert.equal(
		await reasonOf('https://game.example/', lookupReturning(publicIpv4, private192Ipv4)),
		'private_address',
	);
});

test('surfaces DNS failures as network errors', async () => {
	const lookup: LookupAll = async () => {
		throw new Error('dns unavailable');
	};
	assert.equal(await reasonOf('https://game.example/', lookup), 'network_error');
});
