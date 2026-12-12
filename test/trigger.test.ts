import { createHmac } from 'node:crypto';

import type { IHookFunctions, IWebhookFunctions } from 'n8n-workflow';
import { describe, expect, it, vi } from 'vitest';

import { AffFastTrigger, selectEvents } from '../nodes/AffFastTrigger/AffFastTrigger.node';
import { httpError, mockContext } from './helpers';

const SECRET = `whsec_${Buffer.from('a-secret-of-32-bytes-for-tests!!').toString('base64')}`;
const WEBHOOK_URL = 'https://n8n.test/webhook/abc/webhook';
const methods = new AffFastTrigger().webhookMethods.default;
const asHook = (ctx: ReturnType<typeof mockContext>) => ctx as unknown as IHookFunctions;

describe('selectEvents', () => {
	it('joins the lists without duplicates', () => {
		expect(selectEvents(['a.b', 'c.d'], ['c.d', 'e.f'])).toEqual(['a.b', 'c.d', 'e.f']);
	});

	it('subscribes to all event types for the any choice', () => {
		expect(selectEvents(['*', 'a.b'], ['c.d'])).toEqual(['*']);
	});
});

describe('create', () => {
	it('makes the endpoint and stores the ID and the secret', async () => {
		const ctx = mockContext({
			parameters: {
				events: ['conversion.created'],
				options: { moreEvents: ['click.attributed'] },
			},
			responses: [{ id: 'whe_1', secret: SECRET }],
		});
		await expect(methods.create.call(asHook(ctx))).resolves.toBe(true);
		const call = ctx.calls[0];
		expect(call?.request.method).toBe('POST');
		expect(call?.request.url).toBe('https://api.test/v1/webhook_endpoints');
		expect(call?.request.body).toEqual({
			url: WEBHOOK_URL,
			events: ['conversion.created', 'click.attributed'],
			description: 'n8n: My workflow',
		});
		expect(ctx.staticData).toEqual({ webhookId: 'whe_1', secret: SECRET });
	});

	it('refuses an empty list of events and a reply without a secret', async () => {
		const empty = mockContext({ parameters: { events: [], options: {} } });
		await expect(methods.create.call(asHook(empty))).rejects.toThrow('Choose at least one event');
		expect(empty.calls).toHaveLength(0);
		const noSecret = mockContext({ parameters: { events: ['a.b'] }, responses: [{ id: 'whe_1' }] });
		await expect(methods.create.call(asHook(noSecret))).rejects.toThrow('no signing secret');
		expect(noSecret.staticData).toEqual({});
	});
});

describe('checkExists', () => {
	it('is false without a stored ID, and makes no call', async () => {
		const ctx = mockContext();
		await expect(methods.checkExists.call(asHook(ctx))).resolves.toBe(false);
		expect(ctx.calls).toHaveLength(0);
	});

	it('is true when the endpoint exists with the webhook URL of this run', async () => {
		const ctx = mockContext({
			staticData: { webhookId: 'whe_1', secret: SECRET },
			responses: [{ id: 'whe_1', url: WEBHOOK_URL }],
		});
		await expect(methods.checkExists.call(asHook(ctx))).resolves.toBe(true);
		expect(ctx.calls[0]?.request.method).toBe('GET');
		expect(ctx.calls[0]?.request.url).toBe('https://api.test/v1/webhook_endpoints/whe_1');
	});

	it('is false for another URL (a test run) and keeps the stored data', async () => {
		const ctx = mockContext({
			staticData: { webhookId: 'whe_1', secret: SECRET },
			responses: [{ id: 'whe_1', url: 'https://n8n.test/webhook-test/abc/webhook' }],
		});
		await expect(methods.checkExists.call(asHook(ctx))).resolves.toBe(false);
		expect(ctx.staticData.webhookId).toBe('whe_1');
	});

	it('is false on a 404 and forgets the endpoint', async () => {
		const ctx = mockContext({
			staticData: { webhookId: 'whe_1', secret: SECRET },
			responses: [httpError(404, { error: { message: 'Not found', code: 'resource_not_found' } })],
		});
		await expect(methods.checkExists.call(asHook(ctx))).resolves.toBe(false);
		expect(ctx.staticData).toEqual({});
	});

	it('throws any other error', async () => {
		const ctx = mockContext({
			staticData: { webhookId: 'whe_1' },
			responses: [httpError(500, { error: { message: 'Boom' } })],
		});
		await expect(methods.checkExists.call(asHook(ctx))).rejects.toThrow('Boom');
	});
});

describe('delete', () => {
	it('deletes the endpoint and clears the stored data', async () => {
		const ctx = mockContext({
			staticData: { webhookId: 'whe_1', secret: SECRET },
			responses: [{ id: 'whe_1', deleted: true }],
		});
		await expect(methods.delete.call(asHook(ctx))).resolves.toBe(true);
		expect(ctx.calls[0]?.request.method).toBe('DELETE');
		expect(ctx.calls[0]?.request.url).toBe('https://api.test/v1/webhook_endpoints/whe_1');
		expect(ctx.staticData).toEqual({});
	});

	it('treats a 404 as done and returns false for another error', async () => {
		const gone = mockContext({
			staticData: { webhookId: 'whe_1' },
			responses: [httpError(404, { error: { message: 'Not found' } })],
		});
		await expect(methods.delete.call(asHook(gone))).resolves.toBe(true);
		const failed = mockContext({
			staticData: { webhookId: 'whe_1' },
			responses: [httpError(500, { error: { message: 'Boom' } })],
		});
		await expect(methods.delete.call(asHook(failed))).resolves.toBe(false);
		expect(failed.staticData.webhookId).toBe('whe_1');
	});

	it('does nothing without a stored ID', async () => {
		const ctx = mockContext();
		await expect(methods.delete.call(asHook(ctx))).resolves.toBe(true);
		expect(ctx.calls).toHaveLength(0);
	});
});

describe('webhook', () => {
	const body = JSON.stringify({ id: 'evt_1', object: 'event', type: 'conversion.created' });

	function webhookContext(headers: Record<string, string>, rawBody: string | undefined) {
		const json = vi.fn();
		const status = vi.fn(() => ({ json }));
		const staticData = { webhookId: 'whe_1', secret: SECRET };
		const ctx = {
			getWorkflowStaticData: () => staticData,
			getRequestObject: () => ({ rawBody }),
			getHeaderData: () => headers,
			getBodyData: () => (rawBody === undefined ? {} : JSON.parse(rawBody)),
			getResponseObject: () => ({ status }),
			helpers: { returnJsonArray: (value: unknown) => [{ json: value }] },
		};
		return { ctx: ctx as unknown as IWebhookFunctions, status, json };
	}

	function signedHeaders(raw: string, timestamp = Math.floor(Date.now() / 1000), secret = SECRET) {
		const key = Buffer.from(secret.slice('whsec_'.length), 'base64');
		const digest = createHmac('sha256', key).update(`evt_1.${timestamp}.${raw}`).digest('base64');
		return {
			'webhook-id': 'evt_1',
			'webhook-timestamp': String(timestamp),
			'webhook-signature': `v1,${digest}`,
		};
	}

	const trigger = new AffFastTrigger();

	it('starts the workflow with the event for a valid signature', async () => {
		const { ctx, status } = webhookContext(signedHeaders(body), body);
		const result = await trigger.webhook.call(ctx);
		expect(result.workflowData?.[0]?.[0]?.json).toEqual(JSON.parse(body));
		expect(status).not.toHaveBeenCalled();
	});

	it('answers 401 and starts no workflow for a wrong secret', async () => {
		const other = `whsec_${Buffer.from('another-secret-of-32-bytes-test!').toString('base64')}`;
		const { ctx, status } = webhookContext(signedHeaders(body, undefined, other), body);
		const result = await trigger.webhook.call(ctx);
		expect(result.workflowData).toBeUndefined();
		expect(result.noWebhookResponse).toBe(true);
		expect(status).toHaveBeenCalledWith(401);
	});

	it('answers 401 for a changed body, an old timestamp and a missing header', async () => {
		const changed = webhookContext(signedHeaders(body), body.replace('conversion', 'payout'));
		expect((await trigger.webhook.call(changed.ctx)).workflowData).toBeUndefined();
		expect(changed.status).toHaveBeenCalledWith(401);
		const old = webhookContext(signedHeaders(body, Math.floor(Date.now() / 1000) - 3600), body);
		expect((await trigger.webhook.call(old.ctx)).workflowData).toBeUndefined();
		const missing = webhookContext({}, body);
		expect((await trigger.webhook.call(missing.ctx)).workflowData).toBeUndefined();
		expect(missing.status).toHaveBeenCalledWith(401);
	});

	it('answers 401 when n8n gives no raw body', async () => {
		const { ctx, status } = webhookContext(signedHeaders(body), undefined);
		expect((await trigger.webhook.call(ctx)).workflowData).toBeUndefined();
		expect(status).toHaveBeenCalledWith(401);
	});
});
