import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';

import { AffFast } from '../nodes/AffFast/AffFast.node';
import { filtersToQuery, locatorValue } from '../nodes/AffFast/execute';
import { httpError, mockContext } from './helpers';

const node = new AffFast();

async function run(
	parameters: Record<string, unknown>,
	responses: unknown[],
	extra: { items?: IDataObject[] } = {},
) {
	const ctx = mockContext({
		parameters,
		responses,
		...extra,
	});
	const result = await node.execute.call(ctx as unknown as IExecuteFunctions);
	return { ctx, items: result[0]?.map((item) => item.json) ?? [] };
}

const list = (ids: string[], hasMore = false) => ({
	object: 'list',
	has_more: hasMore,
	data: ids.map((id) => ({ id })),
});

describe('locatorValue', () => {
	it('reads a resource locator and a plain string', () => {
		expect(locatorValue({ __rl: true, mode: 'list', value: 'prog_1' })).toBe('prog_1');
		expect(locatorValue('prog_2')).toBe('prog_2');
		expect(locatorValue({ mode: 'list', value: '' })).toBeUndefined();
		expect(locatorValue(undefined)).toBeUndefined();
	});
});

describe('filtersToQuery', () => {
	it('maps the names and values to the query of the API', () => {
		expect(
			filtersToQuery({
				q: 'shoes',
				status: ['pending', 'paid'],
				soldFrom: '2026-12-01T00:00:00Z',
				program: { mode: 'id', value: 'prog_1' },
				active: false,
			}),
		).toEqual({
			q: 'shoes',
			status: ['pending', 'paid'],
			'sold_at[gte]': '2026-12-01T00:00:00Z',
			program: 'prog_1',
			active: false,
		});
	});

	it('maps the event types and leaves the historic switch to the event operation', () => {
		expect(filtersToQuery({ types: ['conversion.created'], includeHistoric: true })).toEqual({
			type: ['conversion.created'],
		});
	});
});

describe('the AffFast node', () => {
	it('creates a link', async () => {
		const { ctx, items } = await run(
			{
				resource: 'link',
				operation: 'create',
				destination: 'https://shop.test/a',
				additionalFields: { program: { mode: 'list', value: 'prog_1' }, active: false },
			},
			[{ id: 'lnk_1', object: 'link' }],
		);
		expect(items).toEqual([{ id: 'lnk_1', object: 'link' }]);
		expect(ctx.calls[0]?.request).toMatchObject({
			method: 'POST',
			url: 'https://api.test/v1/links',
			body: { destination: 'https://shop.test/a', program: 'prog_1', active: false },
		});
	});

	it('gets a conversion by ID', async () => {
		const { ctx } = await run(
			{ resource: 'conversion', operation: 'get', conversionId: 'conv_1' },
			[{ id: 'conv_1' }],
		);
		expect(ctx.calls[0]?.request.url).toBe('https://api.test/v1/conversions/conv_1');
	});

	it('returns one item for each object of a list, with Return All', async () => {
		const { ctx, items } = await run(
			{
				resource: 'program',
				operation: 'getAll',
				returnAll: true,
				filters: { q: 'amazon', status: ['joined'] },
			},
			[list(['a', 'b'], true), list(['c'])],
		);
		expect(items.map((i) => i.id)).toEqual(['a', 'b', 'c']);
		expect(ctx.calls[0]?.request.url).toBe(
			'https://api.test/v1/programs?q=amazon&status=joined&limit=100',
		);
	});

	it('limits a list', async () => {
		const { items } = await run(
			{ resource: 'merchant', operation: 'getAll', returnAll: false, limit: 2, filters: {} },
			[list(['a', 'b', 'c'], true)],
		);
		expect(items).toHaveLength(2);
	});

	it('lists events with historic events when the user asks for them', async () => {
		const { ctx } = await run(
			{
				resource: 'event',
				operation: 'getAll',
				returnAll: false,
				limit: 5,
				filters: { includeHistoric: true },
			},
			[list([])],
		);
		expect(ctx.calls[0]?.request.url).toBe('https://api.test/v1/events?limit=5');
	});

	it('lists events with the type filter and without historic events', async () => {
		const { ctx } = await run(
			{
				resource: 'event',
				operation: 'getAll',
				returnAll: false,
				limit: 5,
				filters: { types: ['conversion.created', 'payout.created'] },
			},
			[list([])],
		);
		expect(ctx.calls[0]?.request.url).toBe(
			'https://api.test/v1/events?type=conversion.created&type=payout.created&historic=false&limit=5',
		);
	});

	it('returns an error of an item with Continue On Fail', async () => {
		const ctx = mockContext({
			parameters: { resource: 'link', operation: 'get', linkId: 'lnk_x' },
			responses: [httpError(404, { error: { message: 'No such link' } })],
		});
		const withContinue = { ...ctx, continueOnFail: () => true } as unknown as IExecuteFunctions;
		const result = await node.execute.call(withContinue);
		expect(result[0]?.[0]?.json).toEqual({ error: 'No such link' });
	});

	it('throws a NodeApiError with the message of the API', async () => {
		const ctx = mockContext({
			parameters: { resource: 'link', operation: 'get', linkId: 'lnk_x' },
			responses: [httpError(404, { error: { message: 'No such link' } })],
		});
		await expect(node.execute.call(ctx as unknown as IExecuteFunctions)).rejects.toThrow(
			'No such link',
		);
	});

	it('makes a deeplink and reports an error of the item', async () => {
		const ok = await run(
			{
				resource: 'deeplink',
				operation: 'create',
				program: { mode: 'list', value: 'prog_1' },
				url: 'https://shop.test/p',
				save: false,
			},
			[
				{
					object: 'deeplink_batch',
					results: [{ index: 0, url: 'https://go.test/x', link: null, error: null }],
				},
			],
		);
		expect(ok.items).toEqual([{ url: 'https://go.test/x', link: null }]);
		expect(ok.ctx.calls[0]?.request.body).toEqual({
			items: [{ program: 'prog_1', url: 'https://shop.test/p', save: false }],
		});
		await expect(
			run(
				{
					resource: 'deeplink',
					operation: 'create',
					program: 'prog_1',
					url: 'x',
					save: false,
				},
				[{ results: [{ index: 0, url: null, link: null, error: { message: 'Not supported' } }] }],
			),
		).rejects.toThrow('Not supported');
	});

	it('gets stats: one item for each row with a group, the totals without', async () => {
		const stats = {
			object: 'stats',
			totals: { clicks: 3 },
			rows: [{ network: 'awin' }, { network: 'tradedoubler' }],
		};
		const grouped = await run(
			{
				resource: 'stats',
				operation: 'get',
				groupBy: ['day', 'network'],
				dateFrom: '2026-12-01',
				dateTo: '2026-12-07',
				filters: { currency: 'EUR' },
			},
			[stats],
		);
		expect(grouped.items).toEqual(stats.rows);
		expect(grouped.ctx.calls[0]?.request.url).toBe(
			'https://api.test/v1/stats?currency=EUR&group_by=day&group_by=network&date%5Bgte%5D=2026-12-01&date%5Blte%5D=2026-12-07',
		);
		const totals = await run({ resource: 'stats', operation: 'get', groupBy: [], filters: {} }, [
			stats,
		]);
		expect(totals.items).toEqual([stats]);
	});

	it('starts a sync and sends from only for a backfill', async () => {
		const sync = await run(
			{
				resource: 'connection',
				operation: 'sync',
				connection: { mode: 'list', value: 'conn_1' },
				kind: 'backfill',
				from: '2026-01-01',
			},
			[{ id: 'sync_1', status: 'queued' }],
		);
		expect(sync.ctx.calls[0]?.request).toMatchObject({
			method: 'POST',
			url: 'https://api.test/v1/connections/conn_1/sync',
			body: { kind: 'backfill', from: '2026-01-01' },
		});
		const incremental = await run(
			{
				resource: 'connection',
				operation: 'sync',
				connection: 'conn_1',
				kind: 'incremental',
				from: '2026-01-01',
			},
			[{}],
		);
		expect(incremental.ctx.calls[0]?.request.body).toEqual({ kind: 'incremental' });
	});

	it('creates a note, a goal and tag changes', async () => {
		const note = await run(
			{ resource: 'note', operation: 'create', subject: 'conv_1', body: 'Check this' },
			[{ id: 'note_1' }],
		);
		expect(note.ctx.calls[0]?.request.body).toEqual({ subject: 'conv_1', body: 'Check this' });

		const goal = await run(
			{
				resource: 'goal',
				operation: 'create',
				name: 'Q1',
				metric: 'commission',
				period: 'quarter',
				target: 5000,
				additionalFields: { currency: 'EUR', scope_id: '' },
			},
			[{ id: 'goal_1' }],
		);
		expect(goal.ctx.calls[0]?.request.body).toEqual({
			name: 'Q1',
			metric: 'commission',
			period: 'quarter',
			target: '5000',
			currency: 'EUR',
		});

		const add = await run(
			{
				resource: 'tag',
				operation: 'addObject',
				tag: { mode: 'list', value: 'tag_1' },
				objectIds: 'conv_1, lnk_2 ,',
			},
			[{ id: 'tag_1' }],
		);
		expect(add.ctx.calls[0]?.request).toMatchObject({
			method: 'POST',
			url: 'https://api.test/v1/tags/tag_1/objects',
			body: { objects: ['conv_1', 'lnk_2'] },
		});

		const remove = await run(
			{ resource: 'tag', operation: 'removeObject', tag: 'tag_1', objectId: 'conv_1' },
			[{ id: 'tag_1' }],
		);
		expect(remove.ctx.calls[0]?.request).toMatchObject({
			method: 'DELETE',
			url: 'https://api.test/v1/tags/tag_1/objects/conv_1',
		});
	});

	it('refuses an empty required locator', async () => {
		await expect(
			run(
				{
					resource: 'connection',
					operation: 'sync',
					connection: { mode: 'list', value: '' },
					kind: 'incremental',
				},
				[],
			),
		).rejects.toThrow('is empty');
	});
});

describe('the list search of the dropdowns', () => {
	it('searches with q and the limit 100 and returns a cursor', async () => {
		const ctx = mockContext({
			responses: [{ data: [{ id: 'prog_1', name: 'Amazon' }, { id: 'prog_2' }], has_more: true }],
		});
		const result = await node.methods.listSearch.searchPrograms.call(
			ctx as never,
			'amaz',
			'prog_0',
		);
		expect(result).toEqual({
			results: [
				{ name: 'Amazon', value: 'prog_1' },
				{ name: 'prog_2', value: 'prog_2' },
			],
			paginationToken: 'prog_2',
		});
		expect(ctx.calls[0]?.request.url).toBe(
			'https://api.test/v1/programs?limit=100&q=amaz&starting_after=prog_0',
		);
	});

	it('names a connection by its label, then by its network', async () => {
		const ctx = mockContext({
			responses: [
				{
					data: [
						{ id: 'conn_1', label: 'Main', network: 'awin' },
						{ id: 'conn_2', network: 'awin' },
					],
					has_more: false,
				},
			],
		});
		const result = await node.methods.listSearch.searchConnections.call(ctx as never);
		expect(result.results.map((r) => r.name)).toEqual(['Main', 'awin']);
		expect(result.paginationToken).toBeUndefined();
	});
});
