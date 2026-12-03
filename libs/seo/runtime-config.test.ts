import assert from 'node:assert/strict';
import test from 'node:test';
import { readClarityProjectId, readVerificationEnv } from './runtime-config.ts';

test('readVerificationEnv returns only populated keys and omits verification when unset', () => {
	assert.equal(readVerificationEnv({}), undefined);
	assert.equal(readVerificationEnv({ GSC_VERIFICATION: '  ', BING_VERIFICATION: '' }), undefined);
	assert.deepEqual(readVerificationEnv({ GSC_VERIFICATION: ' gsc-token ' }), { google: 'gsc-token' });
	assert.deepEqual(readVerificationEnv({ BING_VERIFICATION: ' bing-token ' }), {
		other: { 'msvalidate.01': 'bing-token' },
	});
	assert.deepEqual(readVerificationEnv({ GSC_VERIFICATION: 'gsc', BING_VERIFICATION: 'bing' }), {
		google: 'gsc',
		other: { 'msvalidate.01': 'bing' },
	});
});

test('readClarityProjectId validates allowed characters and length', () => {
	assert.equal(readClarityProjectId({}), undefined);
	assert.equal(readClarityProjectId({ CLARITY_PROJECT_ID: 'ab' }), undefined);
	assert.equal(readClarityProjectId({ CLARITY_PROJECT_ID: 'bad/id' }), undefined);
	assert.equal(readClarityProjectId({ CLARITY_PROJECT_ID: ' abc_123-XYZ ' }), 'abc_123-XYZ');
});
