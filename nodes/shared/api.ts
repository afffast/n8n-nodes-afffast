import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	IWebhookFunctions,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

import type { ApiOperation } from './operations';
import { fillPath } from './operations';

export type ApiContext =
	IExecuteFunctions | IHookFunctions | IWebhookFunctions | ILoadOptionsFunctions;

/**
 * The one credential type. The apps have no API key option (issue #1342): a key would get around the
 * plan gate of the automation apps.
 */
export const CREDENTIAL_NAME = 'affFastOAuth2Api';

export const DEFAULT_BASE_URL = 'https://api.afffast.com';

/** The largest page that the API allows. */
export const MAX_PAGE_SIZE = 100;

export type QueryValue = string | number | boolean | readonly string[] | undefined;
export type Query = Record<string, QueryValue>;

/** The Stripe-style list envelope of the API. */
export interface ListEnvelope {
	object: 'list';
	data: IDataObject[];
	has_more: boolean;
	url?: string;
}

export function baseUrlOf(value: unknown): string {
	const text = typeof value === 'string' ? value.trim() : '';
	return (text === '' ? DEFAULT_BASE_URL : text).replace(/\/+$/, '');
}

/** Build a query string. An array repeats the key (`type=a&type=b`), as the API expects. */
export function buildQueryString(query: Query): string {
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(query)) {
		if (value === undefined || value === '') continue;
		if (typeof value === 'object') {
			for (const item of value) params.append(key, item);
			continue;
		}
		params.append(key, String(value));
	}
	return params.toString();
}

export interface RequestOptions {
	query?: Query;
	body?: IDataObject;
	pathParams?: Record<string, string>;
}

/**
 * Call one API operation with the OAuth credential. The helper adds the OAuth token. An API error
 * becomes a `NodeApiError`.
 */
export async function apiRequest(
	ctx: ApiContext,
	operation: ApiOperation,
	options: RequestOptions = {},
): Promise<unknown> {
	const credentials = await ctx.getCredentials(CREDENTIAL_NAME);
	const queryString = buildQueryString(options.query ?? {});
	const path = fillPath(operation.path, options.pathParams ?? {});
	const request: IHttpRequestOptions = {
		method: operation.method as IHttpRequestMethods,
		url: `${baseUrlOf(credentials.baseUrl)}${path}${queryString === '' ? '' : `?${queryString}`}`,
		headers: { Accept: 'application/json' },
		json: true,
	};
	if (options.body !== undefined) request.body = options.body;
	try {
		return await ctx.helpers.httpRequestWithAuthentication.call(ctx, CREDENTIAL_NAME, request);
	} catch (error) {
		throw toApiError(ctx, error);
	}
}

interface ApiErrorBody {
	error?: { type?: string; code?: string; message?: string; doc_url?: string; request_id?: string };
}

/** Find the API error envelope in an error that the HTTP helper throws. */
function errorBodyOf(error: unknown): ApiErrorBody | undefined {
	if (typeof error !== 'object' || error === null) return undefined;
	const record = error as Record<string, unknown>;
	const candidates = [record.error, (record.response as Record<string, unknown> | undefined)?.body];
	for (const candidate of candidates) {
		if (typeof candidate === 'object' && candidate !== null && 'error' in candidate) {
			return candidate as ApiErrorBody;
		}
	}
	return undefined;
}

/** Map an error of the HTTP helper to a `NodeApiError` with the message of the API. */
export function toApiError(ctx: Pick<ApiContext, 'getNode'>, error: unknown): NodeApiError {
	if (error instanceof NodeApiError) return error;
	const detail = errorBodyOf(error)?.error;
	const base = (
		typeof error === 'object' && error !== null ? error : { message: String(error) }
	) as {
		message?: string;
		httpCode?: string;
	};
	if (detail?.message === undefined) {
		return new NodeApiError(ctx.getNode(), base as never);
	}
	const parts = [detail.message];
	if (detail.doc_url !== undefined) parts.push(detail.doc_url);
	return new NodeApiError(ctx.getNode(), base as never, {
		message: detail.message,
		description: [
			detail.code === undefined ? undefined : `Code: ${detail.code}`,
			detail.request_id === undefined ? undefined : `Request ID: ${detail.request_id}`,
			detail.doc_url,
		]
			.filter((part) => part !== undefined)
			.join('\n'),
	});
}

/**
 * Read a list with cursor paging. With `limit`, read only that many objects. Without `limit`, read
 * all pages. A page has at most 100 objects.
 */
export async function apiRequestList(
	ctx: ApiContext,
	operation: ApiOperation,
	query: Query,
	limit?: number,
): Promise<IDataObject[]> {
	const result: IDataObject[] = [];
	let cursor: string | undefined;
	for (;;) {
		const remaining = limit === undefined ? MAX_PAGE_SIZE : limit - result.length;
		const response = (await apiRequest(ctx, operation, {
			query: {
				...query,
				limit: Math.min(MAX_PAGE_SIZE, remaining),
				starting_after: cursor,
			},
		})) as ListEnvelope;
		result.push(...response.data);
		const last = response.data.at(-1);
		const done =
			!response.has_more ||
			last === undefined ||
			typeof last.id !== 'string' ||
			(limit !== undefined && result.length >= limit);
		if (done) break;
		cursor = last.id as string;
	}
	return limit === undefined ? result : result.slice(0, limit);
}
