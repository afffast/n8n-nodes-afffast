import type {
	IDataObject,
	IHookFunctions,
	ILoadOptionsFunctions,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { apiRequest } from '../shared/api';
import { ALL_EVENT_TYPES, ANY_EVENT, CURATED_EVENT_TYPES, eventLabel } from '../shared/eventTypes';
import { OPERATIONS } from '../shared/operations';
import { verifySignature } from './signature';

interface StaticData extends IDataObject {
	webhookId?: string;
	secret?: string;
}

interface EndpointResponse extends IDataObject {
	id: string;
	url?: string;
	secret?: string;
}

const eventOptions: INodePropertyOptions[] = [
	{
		name: 'Any Event Type',
		value: ANY_EVENT,
		description: 'Start the workflow for each event type',
	},
	...CURATED_EVENT_TYPES.map((type) => ({ name: eventLabel(type), value: type })),
];

/** The event types that the endpoint gets, from the two node parameters. */
export function selectEvents(events: string[], moreEvents: string[]): string[] {
	if (events.includes(ANY_EVENT)) return [ANY_EVENT];
	return [...new Set([...events, ...moreEvents])];
}

function isNotFound(error: unknown): boolean {
	if (typeof error !== 'object' || error === null) return false;
	const { httpCode, statusCode } = error as { httpCode?: unknown; statusCode?: unknown };
	return String(httpCode) === '404' || String(statusCode) === '404';
}

export class AffFastTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'AffFast Trigger',
		name: 'affFastTrigger',
		icon: { light: 'file:afffast.svg', dark: 'file:afffast.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Start a workflow when an event happens in AffFast',
		defaults: { name: 'AffFast Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'affFastOAuth2Api', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				default: ['conversion.created'],
				options: eventOptions,
				description: 'The events that start the workflow',
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				displayOptions: { hide: { events: [ANY_EVENT] } },
				options: [
					{
						displayName: 'Additional Event Names or IDs',
						name: 'moreEvents',
						type: 'multiOptions',
						default: [],
						typeOptions: { loadOptionsMethod: 'getEventTypes' },
						description:
							'More event types. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
					},
				],
			},
		],
	};

	methods = {
		loadOptions: {
			// Each event type of the API, in the order of the API.
			async getEventTypes(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				return ALL_EVENT_TYPES.map((type) => ({ name: eventLabel(type), value: type }));
			},
		},
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node') as StaticData;
				if (data.webhookId === undefined) return false;
				try {
					const endpoint = (await apiRequest(this, OPERATIONS.retrieveWebhookEndpoint, {
						pathParams: { id: data.webhookId },
					})) as EndpointResponse;
					// A test run has another webhook URL. Make a new endpoint for it.
					return endpoint.url === this.getNodeWebhookUrl('default');
				} catch (error) {
					if (!isNotFound(error)) throw new NodeApiError(this.getNode(), error as JsonObject);
					delete data.webhookId;
					delete data.secret;
					return false;
				}
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const events = selectEvents(
					this.getNodeParameter('events', []) as string[],
					(this.getNodeParameter('options', {}) as { moreEvents?: string[] }).moreEvents ?? [],
				);
				if (events.length === 0) {
					throw new NodeOperationError(this.getNode(), 'Choose at least one event');
				}
				const endpoint = (await apiRequest(this, OPERATIONS.createWebhookEndpoint, {
					body: {
						url: this.getNodeWebhookUrl('default'),
						events,
						description: `n8n: ${this.getWorkflow().name}`,
					},
				})) as EndpointResponse;
				if (endpoint.secret === undefined) {
					throw new NodeOperationError(this.getNode(), 'The API sent no signing secret');
				}
				const data = this.getWorkflowStaticData('node') as StaticData;
				data.webhookId = endpoint.id;
				data.secret = endpoint.secret;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node') as StaticData;
				if (data.webhookId === undefined) return true;
				try {
					await apiRequest(this, OPERATIONS.deleteWebhookEndpoint, {
						pathParams: { id: data.webhookId },
					});
				} catch (error) {
					if (!isNotFound(error)) return false;
				}
				delete data.webhookId;
				delete data.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const data = this.getWorkflowStaticData('node') as StaticData;
		const request = this.getRequestObject();
		const raw = (request as { rawBody?: Buffer | string }).rawBody;
		const header = (name: string): string | undefined => {
			const value = this.getHeaderData()[name];
			return typeof value === 'string' ? value : undefined;
		};
		const result =
			data.secret === undefined || raw === undefined
				? { ok: false as const, reason: 'No signing secret or no raw body' }
				: verifySignature(
						data.secret,
						{
							id: header('webhook-id'),
							timestamp: header('webhook-timestamp'),
							signature: header('webhook-signature'),
						},
						raw.toString(),
					);
		if (!result.ok) {
			const response = this.getResponseObject();
			response.status(401).json({ error: result.reason });
			return { noWebhookResponse: true };
		}
		return { workflowData: [this.helpers.returnJsonArray(this.getBodyData())] };
	}
}
