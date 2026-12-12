import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import type { Query } from '../shared/api';
import { apiRequest, apiRequestList } from '../shared/api';
import type { ApiOperation } from '../shared/operations';
import { OPERATIONS } from '../shared/operations';

/** A resource locator value (`{ mode, value }`) or a plain string becomes the ID text. */
export function locatorValue(input: unknown): string | undefined {
	if (typeof input === 'string') return input === '' ? undefined : input;
	if (typeof input === 'object' && input !== null && 'value' in input) {
		return locatorValue((input as { value: unknown }).value);
	}
	return undefined;
}

/** The query names of the filters. A name that is not here has the same name in the API. */
const FILTER_QUERY_NAMES: Record<string, string> = {
	soldFrom: 'sold_at[gte]',
	soldTo: 'sold_at[lte]',
	createdFrom: 'created_at[gte]',
	createdTo: 'created_at[lte]',
	types: 'type',
};

const LOCATOR_FILTERS = new Set(['program', 'site', 'connection']);

function toQueryValue(value: unknown): Query[string] {
	if (Array.isArray(value)) return value.map(String);
	if (typeof value === 'boolean' || typeof value === 'number') return value;
	if (typeof value === 'string') return value;
	return undefined;
}

/** Map the filters of a node to the query of the API. The event handler reads `includeHistoric`. */
export function filtersToQuery(filters: IDataObject): Query {
	const query: Query = {};
	for (const [name, value] of Object.entries(filters)) {
		if (name === 'includeHistoric') continue;
		const queryName = FILTER_QUERY_NAMES[name] ?? name;
		query[queryName] = LOCATOR_FILTERS.has(name) ? locatorValue(value) : toQueryValue(value);
	}
	return query;
}

function required(ctx: IExecuteFunctions, name: string, index: number): string {
	const value = locatorValue(ctx.getNodeParameter(name, index));
	if (value === undefined) {
		throw new NodeOperationError(ctx.getNode(), `The field "${name}" is empty`, {
			itemIndex: index,
		});
	}
	return value;
}

async function getMany(
	ctx: IExecuteFunctions,
	index: number,
	operation: ApiOperation,
	extraQuery: Query = {},
): Promise<IDataObject[]> {
	const returnAll = ctx.getNodeParameter('returnAll', index) as boolean;
	const limit = returnAll ? undefined : (ctx.getNodeParameter('limit', index) as number);
	const filters = ctx.getNodeParameter('filters', index, {}) as IDataObject;
	return await apiRequestList(ctx, operation, { ...filtersToQuery(filters), ...extraQuery }, limit);
}

function splitIds(text: string): string[] {
	return text
		.split(',')
		.map((part) => part.trim())
		.filter((part) => part !== '');
}

type Handler = (ctx: IExecuteFunctions, index: number) => Promise<IDataObject[]>;

async function createLink(ctx: IExecuteFunctions, i: number): Promise<IDataObject[]> {
	const extra = ctx.getNodeParameter('additionalFields', i, {}) as IDataObject;
	const body: IDataObject = { destination: ctx.getNodeParameter('destination', i) as string };
	const program = locatorValue(extra.program);
	const site = locatorValue(extra.site);
	if (program !== undefined) body.program = program;
	if (site !== undefined) body.site = site;
	if (typeof extra.active === 'boolean') body.active = extra.active;
	return [(await apiRequest(ctx, OPERATIONS.createLink, { body })) as IDataObject];
}

async function createDeeplink(ctx: IExecuteFunctions, i: number): Promise<IDataObject[]> {
	const item: IDataObject = {
		program: required(ctx, 'program', i),
		url: ctx.getNodeParameter('url', i) as string,
		save: ctx.getNodeParameter('save', i) as boolean,
	};
	const response = (await apiRequest(ctx, OPERATIONS.createDeeplinks, {
		body: { items: [item] },
	})) as {
		results: Array<{ url: string | null; link: IDataObject | null; error: IDataObject | null }>;
	};
	const result = response.results[0];
	if (result?.error) {
		throw new NodeOperationError(ctx.getNode(), String(result.error.message), { itemIndex: i });
	}
	return [{ url: result?.url ?? null, link: result?.link ?? null }];
}

async function getStats(ctx: IExecuteFunctions, i: number): Promise<IDataObject[]> {
	const groupBy = ctx.getNodeParameter('groupBy', i, []) as string[];
	const query: Query = {
		...filtersToQuery(ctx.getNodeParameter('filters', i, {}) as IDataObject),
		group_by: groupBy.length === 0 ? undefined : groupBy,
		'date[gte]': ctx.getNodeParameter('dateFrom', i, '') as string,
		'date[lte]': ctx.getNodeParameter('dateTo', i, '') as string,
	};
	const stats = (await apiRequest(ctx, OPERATIONS.getStats, { query })) as IDataObject & {
		rows?: IDataObject[];
	};
	// With a group, return one item for each row. Without a group, return the totals.
	return groupBy.length > 0 && Array.isArray(stats.rows) ? stats.rows : [stats];
}

async function syncConnection(ctx: IExecuteFunctions, i: number): Promise<IDataObject[]> {
	const kind = ctx.getNodeParameter('kind', i) as string;
	const body: IDataObject = { kind };
	const from = ctx.getNodeParameter('from', i, '') as string;
	if (kind === 'backfill' && from !== '') body.from = from;
	return [
		(await apiRequest(ctx, OPERATIONS.syncConnection, {
			pathParams: { id: required(ctx, 'connection', i) },
			body,
		})) as IDataObject,
	];
}

async function createGoal(ctx: IExecuteFunctions, i: number): Promise<IDataObject[]> {
	const extra = ctx.getNodeParameter('additionalFields', i, {}) as IDataObject;
	const body: IDataObject = {
		name: ctx.getNodeParameter('name', i) as string,
		metric: ctx.getNodeParameter('metric', i) as string,
		period: ctx.getNodeParameter('period', i) as string,
		target: String(ctx.getNodeParameter('target', i) as number),
	};
	for (const [key, value] of Object.entries(extra)) {
		if (value !== '') body[key] = value;
	}
	return [(await apiRequest(ctx, OPERATIONS.createGoal, { body })) as IDataObject];
}

/** The handlers. The key is `<resource>:<operation>`. */
export const HANDLERS: Record<string, Handler> = {
	'link:create': createLink,
	'link:get': async (ctx, i) => [
		(await apiRequest(ctx, OPERATIONS.retrieveLink, {
			pathParams: { id: required(ctx, 'linkId', i) },
		})) as IDataObject,
	],
	'link:getAll': async (ctx, i) => await getMany(ctx, i, OPERATIONS.listLinks),
	'deeplink:create': createDeeplink,
	'conversion:get': async (ctx, i) => [
		(await apiRequest(ctx, OPERATIONS.retrieveConversion, {
			pathParams: { id: required(ctx, 'conversionId', i) },
		})) as IDataObject,
	],
	'conversion:getAll': async (ctx, i) => await getMany(ctx, i, OPERATIONS.listConversions),
	'program:getAll': async (ctx, i) => await getMany(ctx, i, OPERATIONS.listPrograms),
	'merchant:getAll': async (ctx, i) => await getMany(ctx, i, OPERATIONS.listMerchants),
	'stats:get': getStats,
	'connection:getAll': async (ctx, i) => await getMany(ctx, i, OPERATIONS.listConnections),
	'connection:sync': syncConnection,
	'note:create': async (ctx, i) => [
		(await apiRequest(ctx, OPERATIONS.createNote, {
			body: {
				subject: ctx.getNodeParameter('subject', i) as string,
				body: ctx.getNodeParameter('body', i) as string,
			},
		})) as IDataObject,
	],
	'tag:getAll': async (ctx, i) => await getMany(ctx, i, OPERATIONS.listTags),
	'tag:addObject': async (ctx, i) => [
		(await apiRequest(ctx, OPERATIONS.addTagObjects, {
			pathParams: { id: required(ctx, 'tag', i) },
			body: { objects: splitIds(ctx.getNodeParameter('objectIds', i) as string) },
		})) as IDataObject,
	],
	'tag:removeObject': async (ctx, i) => [
		(await apiRequest(ctx, OPERATIONS.removeTagObject, {
			pathParams: {
				id: required(ctx, 'tag', i),
				object_id: ctx.getNodeParameter('objectId', i) as string,
			},
		})) as IDataObject,
	],
	'goal:create': createGoal,
	'event:getAll': async (ctx, i) => {
		const filters = ctx.getNodeParameter('filters', i, {}) as IDataObject;
		return await getMany(ctx, i, OPERATIONS.listEvents, {
			historic: filters.includeHistoric === true ? undefined : false,
		});
	},
};
