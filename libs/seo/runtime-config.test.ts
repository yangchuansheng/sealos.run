import assert from 'node:assert/strict';
import test from 'node:test';
import { readClarityProjectId, readVerificationEnv } from './runtime-config.ts';

test('readVerificationEnv returns only populated keys and omits verification when unset', () => {
	assert.equal(readVerificationEnv({}), undefined);
	assert.equal(
		readVerificationEnv({
			GSC_VERIFICATION: '  ',
			BING_VERIFICATION: '',
			BAIDU_VERIFICATION: '   ',
			SO360_VERIFICATION: ' ',
			SOGOU_VERIFICATION: '',
		}),
		undefined,
	);
	assert.deepEqual(readVerificationEnv({ GSC_VERIFICATION: ' gsc-token ' }), { google: 'gsc-token' });
	assert.deepEqual(readVerificationEnv({ BING_VERIFICATION: ' bing-token ' }), {
		other: { 'msvalidate.01': 'bing-token' },
	});
	assert.deepEqual(readVerificationEnv({ BAIDU_VERIFICATION: ' baidu-token ' }), {
		other: { 'baidu-site-verification': 'baidu-token' },
	});
	assert.deepEqual(readVerificationEnv({ SO360_VERIFICATION: ' so360-token ' }), {
		other: { '360-site-verification': 'so360-token' },
	});
	assert.deepEqual(readVerificationEnv({ SOGOU_VERIFICATION: ' sogou-token ' }), {
		other: { sogou_site_verification: 'sogou-token' },
	});
	assert.deepEqual(
		readVerificationEnv({
			GSC_VERIFICATION: 'gsc',
			BING_VERIFICATION: 'bing',
			BAIDU_VERIFICATION: 'baidu',
			SO360_VERIFICATION: 'so360',
			SOGOU_VERIFICATION: 'sogou',
		}),
		{
			google: 'gsc',
			other: {
				'msvalidate.01': 'bing',
				'baidu-site-verification': 'baidu',
				'360-site-verification': 'so360',
				sogou_site_verification: 'sogou',
			},
		},
	);
});

test('readClarityProjectId validates allowed characters and length', () => {
	assert.equal(readClarityProjectId({}), undefined);
	assert.equal(readClarityProjectId({ CLARITY_PROJECT_ID: 'ab' }), undefined);
	assert.equal(readClarityProjectId({ CLARITY_PROJECT_ID: 'bad/id' }), undefined);
	assert.equal(readClarityProjectId({ CLARITY_PROJECT_ID: ' abc_123-XYZ ' }), 'abc_123-XYZ');
});
