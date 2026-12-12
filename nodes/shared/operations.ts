/**
 * The API operations that the nodes call. `test/openapi.test.ts` checks that each operation ID, method
 * and path exists in `spec/openapi/openapi.yaml`.
 */

export interface ApiOperation {
	/** The `operationId` of the OpenAPI document. */
	operationId: string;
	method: 'GET' | 'POST' | 'DELETE';
	/** The path. `{name}` marks a path parameter. */
	path: string;
}

export const OPERATIONS = {
	createLink: { operationId: 'createLink', method: 'POST', path: '/v1/links' },
	retrieveLink: { operationId: 'retrieveLink', method: 'GET', path: '/v1/links/{id}' },
	listLinks: { operationId: 'listLinks', method: 'GET', path: '/v1/links' },
	createDeeplinks: { operationId: 'createDeeplinks', method: 'POST', path: '/v1/deeplinks' },
	retrieveConversion: {
		operationId: 'retrieveConversion',
		method: 'GET',
		path: '/v1/conversions/{id}',
	},
	listConversions: { operationId: 'listConversions', method: 'GET', path: '/v1/conversions' },
	listPrograms: { operationId: 'listPrograms', method: 'GET', path: '/v1/programs' },
	listMerchants: { operationId: 'listMerchants', method: 'GET', path: '/v1/merchants' },
	getStats: { operationId: 'getStats', method: 'GET', path: '/v1/stats' },
	listConnections: { operationId: 'listConnections', method: 'GET', path: '/v1/connections' },
	syncConnection: {
		operationId: 'syncConnection',
		method: 'POST',
		path: '/v1/connections/{id}/sync',
	},
	createNote: { operationId: 'createNote', method: 'POST', path: '/v1/notes' },
	listTags: { operationId: 'listTags', method: 'GET', path: '/v1/tags' },
	addTagObjects: { operationId: 'addTagObjects', method: 'POST', path: '/v1/tags/{id}/objects' },
	removeTagObject: {
		operationId: 'removeTagObject',
		method: 'DELETE',
		path: '/v1/tags/{id}/objects/{object_id}',
	},
	createGoal: { operationId: 'createGoal', method: 'POST', path: '/v1/goals' },
	listEvents: { operationId: 'listEvents', method: 'GET', path: '/v1/events' },
	listSites: { operationId: 'listSites', method: 'GET', path: '/v1/sites' },
	createWebhookEndpoint: {
		operationId: 'createWebhookEndpoint',
		method: 'POST',
		path: '/v1/webhook_endpoints',
	},
	retrieveWebhookEndpoint: {
		operationId: 'retrieveWebhookEndpoint',
		method: 'GET',
		path: '/v1/webhook_endpoints/{id}',
	},
	deleteWebhookEndpoint: {
		operationId: 'deleteWebhookEndpoint',
		method: 'DELETE',
		path: '/v1/webhook_endpoints/{id}',
	},
} as const satisfies Record<string, ApiOperation>;

/** The path of the operation that the credential test calls. The operation is `retrieveMe`. */
export const ME_PATH = '/v1/me';

/** Fill the path parameters of an operation path. */
export function fillPath(path: string, params: Record<string, string>): string {
	return path.replace(/\{(\w+)\}/g, (_match, name: string) => {
		const value = params[name];
		if (value === undefined) {
			throw new Error(`Missing path parameter ${name}`);
		}
		return encodeURIComponent(value);
	});
}
