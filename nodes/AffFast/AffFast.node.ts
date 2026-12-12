import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodeListSearchItems,
	INodeListSearchResult,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import type { ListEnvelope } from '../shared/api';
import { apiRequest, toApiError } from '../shared/api';
import type { ApiOperation } from '../shared/operations';
import { OPERATIONS } from '../shared/operations';
import { HANDLERS } from './execute';
import { actionProperties } from './properties';

type Titles = (object: IDataObject) => string;

const text = (value: unknown): string | undefined =>
	typeof value === 'string' && value !== '' ? value : undefined;

/** Make a function that searches an API list and returns the options of a resource locator. */
function listSearch(operation: ApiOperation, title: Titles) {
	return async function (
		this: ILoadOptionsFunctions,
		filter?: string,
		paginationToken?: string,
	): Promise<INodeListSearchResult> {
		const response = (await apiRequest(this, operation, {
			query: { limit: 100, q: filter, starting_after: paginationToken },
		})) as ListEnvelope;
		const results: INodeListSearchItems[] = response.data.map((object) => ({
			name: title(object),
			value: String(object.id),
		}));
		const last = response.data.at(-1);
		return {
			results,
			...(response.has_more && last !== undefined ? { paginationToken: String(last.id) } : {}),
		};
	};
}

export class AffFast implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'AffFast',
		name: 'affFast',
		icon: { light: 'file:afffast.svg', dark: 'file:afffast.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Use the AffFast API: links, conversions, programs, stats and more',
		defaults: { name: 'AffFast' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'affFastOAuth2Api', required: true }],
		properties: actionProperties,
	};

	methods = {
		listSearch: {
			searchConnections: listSearch(
				OPERATIONS.listConnections,
				(o) => text(o.label) ?? text(o.network) ?? String(o.id),
			),
			searchPrograms: listSearch(OPERATIONS.listPrograms, (o) => text(o.name) ?? String(o.id)),
			searchSites: listSearch(
				OPERATIONS.listSites,
				(o) => text(o.name) ?? text(o.domain) ?? String(o.id),
			),
			searchTags: listSearch(OPERATIONS.listTags, (o) => text(o.name) ?? String(o.id)),
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				const handler = HANDLERS[`${resource}:${operation}`];
				if (handler === undefined) {
					throw new NodeOperationError(
						this.getNode(),
						`The operation "${operation}" of "${resource}" is not known`,
						{ itemIndex: i },
					);
				}
				const results = await handler(this, i);
				for (const json of results) returnData.push({ json, pairedItem: { item: i } });
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				if (error instanceof NodeOperationError) {
					throw new NodeOperationError(this.getNode(), error, { itemIndex: i });
				}
				throw new NodeApiError(this.getNode(), toApiError(this, error) as unknown as JsonObject, {
					itemIndex: i,
				});
			}
		}
		return [returnData];
	}
}
