import { NodeApiError } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';

import type { ApiContext } from '../nodes/shared/api';
import { apiRequest, apiRequestList, baseUrlOf, buildQueryString } from '../nodes/shared/api';
import { OPERATIONS } from '../nodes/shared/operations';
import { httpError, mockContext } from './helpers';

const asContext = (ctx: ReturnType<typeof mockContext>): ApiContext => ctx as unknown as ApiContext;

describe('buildQueryString', () => {
	it('repeats the key of an array and skips empty values', () => {
		expect(
			buildQueryString({ type: ['a.b', 'c.d'], q: '', limit: 5, active: false, x: undefined }),
		).toBe('type=a.b&type=c.d&limit=5&active=false');
	});

	it('encodes the brackets of a key', () => {
		expect(buildQueryString({ 'sold_at[gte]': '2026-01-01' })).toBe('sold_at%5Bgte%5D=2026-01-01');
	});
});

describe('baseUrlOf', () => {
	it('uses the default and removes the trailing slash', () => {
		expect(baseUrlOf(undefined)).toBe('https://api.afffast.com');
		expect(baseUrlOf(' http://localhost:8080/ ')).toBe('http://localhost:8080');
	});
});

describe('apiRequest', () => {
	it('calls the OAuth2 credential with the base URL of the credential', async () => {
		const ctx = mockContext({ responses: [{ id: 'lnk_1' }] });
		const result = await apiRequest(asContext(ctx), OPERATIONS.retrieveLink, {
			pathParams: { id: 'lnk_1' },
			query: { 'expand[]': ['program'] },
		});
		expect(result).toEqual({ id: 'lnk_1' });
		expect(ctx.calls[0]?.credential).toBe('affFastOAuth2Api');
		expect(ctx.calls[0]?.request.url).toBe('https://api.test/v1/links/lnk_1?expand%5B%5D=program');
		expect(ctx.calls[0]?.request.method).toBe('GET');
	});

	it('maps an API error to a NodeApiError with the message of the API', async () => {
		const body = {
			error: {
				type: 'invalid_request_error',
				code: 'parameter_invalid',
				message: 'The destination is not valid.',
				doc_url: 'https://afffast.com/docs/errors/parameter_invalid',
				request_id: 'req_123',
			},
		};
		const ctx = mockContext({ responses: [httpError(422, body)] });
		const error = await apiRequest(asContext(ctx), OPERATIONS.createLink, { body: {} }).catch(
			(e: unknown) => e,
		);
		expect(error).toBeInstanceOf(NodeApiError);
		const apiError = error as NodeApiError;
		expect(apiError.message).toBe('The destination is not valid.');
		expect(apiError.description).toContain('parameter_invalid');
		expect(apiError.description).toContain('req_123');
	});

	it('maps an error without an API envelope to a NodeApiError', async () => {
		const ctx = mockContext({ responses: [new Error('socket hang up')] });
		const error = await apiRequest(asContext(ctx), OPERATIONS.listTags).catch((e: unknown) => e);
		expect(error).toBeInstanceOf(NodeApiError);
	});
});

describe('apiRequestList', () => {
	const page = (ids: string[], hasMore: boolean) => ({
		object: 'list',
		data: ids.map((id) => ({ id })),
		has_more: hasMore,
	});

	it('follows the cursor until has_more is false', async () => {
		const ctx = mockContext({ responses: [page(['a', 'b'], true), page(['c'], false)] });
		const result = await apiRequestList(asContext(ctx), OPERATIONS.listTags, { q: 'x' });
		expect(result.map((o) => o.id)).toEqual(['a', 'b', 'c']);
		expect(ctx.calls[0]?.request.url).toBe('https://api.test/v1/tags?q=x&limit=100');
		expect(ctx.calls[1]?.request.url).toBe(
			'https://api.test/v1/tags?q=x&limit=100&starting_after=b',
		);
	});

	it('stops at the limit and asks for a smaller last page', async () => {
		const ctx = mockContext({ responses: [page(['a', 'b'], true), page(['c', 'd'], true)] });
		const result = await apiRequestList(asContext(ctx), OPERATIONS.listTags, {}, 3);
		expect(result.map((o) => o.id)).toEqual(['a', 'b', 'c']);
		expect(ctx.calls[0]?.request.url).toContain('limit=3');
		expect(ctx.calls[1]?.request.url).toContain('limit=1');
		expect(ctx.calls).toHaveLength(2);
	});

	it('makes one call for a limit that one page covers', async () => {
		const ctx = mockContext({ responses: [page(['a'], true)] });
		await apiRequestList(asContext(ctx), OPERATIONS.listTags, {}, 1);
		expect(ctx.calls).toHaveLength(1);
	});
});
