import { createHmac, timingSafeEqual } from 'node:crypto';

/** A delivery with a timestamp that is more than 5 minutes from now is refused. */
export const TOLERANCE_SECONDS = 5 * 60;

const SECRET_PREFIX = 'whsec_';

export interface SignatureHeaders {
	id: string | undefined;
	timestamp: string | undefined;
	signature: string | undefined;
}

export type SignatureResult = { ok: true } | { ok: false; reason: string };

/** Make the `v1,<base64>` signature of a delivery (Standard Webhooks). */
export function sign(secret: string, id: string, timestamp: string, rawBody: string): string {
	const key = Buffer.from(
		secret.startsWith(SECRET_PREFIX) ? secret.slice(SECRET_PREFIX.length) : secret,
		'base64',
	);
	const digest = createHmac('sha256', key).update(`${id}.${timestamp}.${rawBody}`).digest('base64');
	return `v1,${digest}`;
}

function sameText(a: string, b: string): boolean {
	const left = Buffer.from(a);
	const right = Buffer.from(b);
	return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Check a Standard Webhooks delivery. `rawBody` is the body bytes as text, before any parsing.
 * `nowSeconds` is the time of the check, in Unix seconds.
 */
export function verifySignature(
	secret: string,
	headers: SignatureHeaders,
	rawBody: string,
	nowSeconds: number = Math.floor(Date.now() / 1000),
): SignatureResult {
	const { id, timestamp, signature } = headers;
	if (id === undefined || timestamp === undefined || signature === undefined) {
		return { ok: false, reason: 'A signature header is missing' };
	}
	if (!/^\d+$/.test(timestamp)) {
		return { ok: false, reason: 'The timestamp is not valid' };
	}
	if (Math.abs(nowSeconds - Number(timestamp)) > TOLERANCE_SECONDS) {
		return { ok: false, reason: 'The timestamp is too old or too new' };
	}
	const expected = sign(secret, id, timestamp, rawBody);
	const matches = signature
		.split(' ')
		.filter((entry) => entry.startsWith('v1,'))
		.map((entry) => sameText(entry, expected));
	// Compare all entries before the answer: the time does not depend on the position of a match.
	return matches.includes(true)
		? { ok: true }
		: { ok: false, reason: 'The signature is not valid' };
}
