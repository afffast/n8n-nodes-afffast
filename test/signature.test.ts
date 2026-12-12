import { createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { sign, TOLERANCE_SECONDS, verifySignature } from '../nodes/AffFastTrigger/signature';

// The vector of the Standard Webhooks test suite (the same as internal/webhooks/sign_test.go).
const SPEC = {
	whsec: 'whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw',
	id: 'msg_p5jXN8AQM9LWM0D4loKWxJek',
	body: '{"test": 2432232314}',
	timestamp: '1614265330',
	signature: 'v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=',
};

const NOW = 1_700_000_000;

function delivery(secret: string, body: string, timestamp = NOW) {
	const key = Buffer.from(secret.slice('whsec_'.length), 'base64');
	const id = 'evt_1';
	const digest = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64');
	return { headers: { id, timestamp: String(timestamp), signature: `v1,${digest}` }, body };
}

describe('sign', () => {
	it('makes the signature of the Standard Webhooks spec vector', () => {
		expect(sign(SPEC.whsec, SPEC.id, SPEC.timestamp, SPEC.body)).toBe(SPEC.signature);
	});
});

describe('verifySignature', () => {
	const secret = `whsec_${Buffer.from('a-secret-of-32-bytes-for-tests!!').toString('base64')}`;

	it('accepts the spec vector', () => {
		const headers = { id: SPEC.id, timestamp: SPEC.timestamp, signature: SPEC.signature };
		expect(verifySignature(SPEC.whsec, headers, SPEC.body, Number(SPEC.timestamp))).toEqual({
			ok: true,
		});
	});

	it('accepts a delivery that node:crypto signed', () => {
		const { headers, body } = delivery(secret, '{"id":"evt_1","object":"event"}');
		expect(verifySignature(secret, headers, body, NOW)).toEqual({ ok: true });
	});

	it('accepts any v1 entry of the header and skips other versions', () => {
		const { headers, body } = delivery(secret, '{}');
		const signature = `v2,xxx v1,AAAA ${headers.signature}`;
		expect(verifySignature(secret, { ...headers, signature }, body, NOW).ok).toBe(true);
	});

	it('refuses a changed body, a wrong secret and a wrong id', () => {
		const { headers, body } = delivery(secret, '{"a":1}');
		expect(verifySignature(secret, headers, '{"a":2}', NOW).ok).toBe(false);
		const other = `whsec_${Buffer.from('another-secret-of-32-bytes-test!').toString('base64')}`;
		expect(verifySignature(other, headers, body, NOW).ok).toBe(false);
		expect(verifySignature(secret, { ...headers, id: 'evt_2' }, body, NOW).ok).toBe(false);
	});

	it('refuses a timestamp more than 5 minutes from now, in both directions', () => {
		const old = delivery(secret, '{}', NOW - TOLERANCE_SECONDS - 1);
		expect(verifySignature(secret, old.headers, old.body, NOW).ok).toBe(false);
		const future = delivery(secret, '{}', NOW + TOLERANCE_SECONDS + 1);
		expect(verifySignature(secret, future.headers, future.body, NOW).ok).toBe(false);
		const edge = delivery(secret, '{}', NOW - TOLERANCE_SECONDS);
		expect(verifySignature(secret, edge.headers, edge.body, NOW).ok).toBe(true);
	});

	it('refuses a missing header, a bad timestamp and an empty signature', () => {
		const { headers, body } = delivery(secret, '{}');
		expect(verifySignature(secret, { ...headers, signature: undefined }, body, NOW).ok).toBe(false);
		expect(verifySignature(secret, { ...headers, id: undefined }, body, NOW).ok).toBe(false);
		expect(verifySignature(secret, { ...headers, timestamp: 'abc' }, body, NOW).ok).toBe(false);
		expect(verifySignature(secret, { ...headers, signature: '' }, body, NOW).ok).toBe(false);
	});
});
