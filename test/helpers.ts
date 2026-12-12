import type { IDataObject, IHttpRequestOptions } from 'n8n-workflow';
import { vi } from 'vitest';

export interface Call {
	credential: string;
	request: IHttpRequestOptions;
}

export interface MockOptions {
	/** The node parameters. A missing parameter returns the default of the call. */
	parameters?: Record<string, unknown>;
	/** The answers of the HTTP helper, one for each call. An `Error` is thrown. */
	responses?: unknown[];
	credentials?: IDataObject;
	staticData?: IDataObject;
	items?: IDataObject[];
}

/** A small fake of the n8n context. It records the calls of `httpRequestWithAuthentication`. */
export function mockContext(options: MockOptions = {}) {
	const calls: Call[] = [];
	const responses = [...(options.responses ?? [])];
	const parameters = options.parameters ?? {};
	const staticData = options.staticData ?? {};
	const httpRequestWithAuthentication = vi.fn(function (
		credential: string,
		request: IHttpRequestOptions,
	) {
		calls.push({ credential, request });
		const response = responses.shift();
		if (response instanceof Error) return Promise.reject(response);
		return Promise.resolve(response);
	});
	const ctx = {
		calls,
		staticData,
		getNode: () => ({ name: 'AffFast', type: 'n8n-nodes-afffast.affFast', typeVersion: 1 }),
		getNodeParameter: (name: string, indexOrDefault?: unknown, maybeDefault?: unknown) => {
			const fallback = typeof indexOrDefault === 'number' ? maybeDefault : indexOrDefault;
			return name in parameters ? parameters[name] : fallback;
		},
		getCredentials: () =>
			Promise.resolve(
				options.credentials ?? { clientId: 'client_test', baseUrl: 'https://api.test' },
			),
		getInputData: () => (options.items ?? [{}]).map((json) => ({ json })),
		continueOnFail: () => false,
		getWorkflowStaticData: () => staticData,
		getWorkflow: () => ({ name: 'My workflow' }),
		getNodeWebhookUrl: () => 'https://n8n.test/webhook/abc/webhook',
		helpers: { httpRequestWithAuthentication },
	};
	return ctx;
}

/** An error like the one that the n8n HTTP helper throws for a 4xx answer. */
export function httpError(status: number, body: unknown): Error {
	return Object.assign(new Error(`Request failed with status code ${status}`), {
		httpCode: String(status),
		statusCode: status,
		error: body,
		response: { body, status },
	});
}
