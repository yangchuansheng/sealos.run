import assert from 'node:assert/strict';
import test from 'node:test';
import { buildContactFormRequestBody, contactFormInputSchema, submitContactFormRequestSchema } from './contact-form.ts';

const requiredValues = {
	companyName: 'Acme',
	serverCount: '10',
	scenario: '',
	contactName: 'Alice',
	contactTel: '13800138000',
};

test('blank scenario is valid and omitted from the request body', () => {
	const parsed = contactFormInputSchema.safeParse(requiredValues);
	assert.equal(parsed.success, true);
	if (!parsed.success) return;

	const body = buildContactFormRequestBody(parsed.data, 'form-version');
	assert.equal(Object.hasOwn(body.formValues, 'scenario'), false);
	assert.equal(body.formValues.serverCount, 10);
	assert.equal(body.formValues.contactDate instanceof Date, true);
	assert.equal(submitContactFormRequestSchema.safeParse(body).success, true);
});

test('entered scenario is trimmed and sent as free text', () => {
	const parsed = contactFormInputSchema.safeParse({
		...requiredValues,
		scenario: '  需要 GPU 调度  ',
	});
	assert.equal(parsed.success, true);
	if (!parsed.success) return;

	const body = buildContactFormRequestBody(parsed.data, 'form-version');
	assert.equal(body.formValues.scenario, '需要 GPU 调度');
	assert.equal(submitContactFormRequestSchema.safeParse(body).success, true);
});

test('company, machine count, contact name, and phone remain required', () => {
	for (const field of ['companyName', 'serverCount', 'contactName', 'contactTel'] as const) {
		const parsed = contactFormInputSchema.safeParse({ ...requiredValues, [field]: '' });
		assert.equal(parsed.success, false, `${field} must be required`);
	}
});

test('machine count must be an integer within the supported range', () => {
	for (const serverCount of ['0', '65536', '1.5', 'ten']) {
		assert.equal(contactFormInputSchema.safeParse({ ...requiredValues, serverCount }).success, false);
	}
});

test('scenario description is capped at 127 characters', () => {
	assert.equal(contactFormInputSchema.safeParse({ ...requiredValues, scenario: 'a'.repeat(127) }).success, true);
	assert.equal(contactFormInputSchema.safeParse({ ...requiredValues, scenario: 'a'.repeat(128) }).success, false);
});
