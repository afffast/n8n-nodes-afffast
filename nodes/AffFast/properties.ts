import type { INodeProperties, INodePropertyMode } from 'n8n-workflow';

import { ALL_EVENT_TYPES, eventLabel } from '../shared/eventTypes';

export type Resource =
	| 'link'
	| 'deeplink'
	| 'conversion'
	| 'program'
	| 'merchant'
	| 'stats'
	| 'connection'
	| 'note'
	| 'tag'
	| 'goal'
	| 'event';

function locatorModes(searchListMethod: string): INodePropertyMode[] {
	// The n8n lint rule `node-param-default-missing` asks for a `default` on each mode. The type
	// `INodePropertyMode` has no such field, so the cast is needed.
	return [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			typeOptions: { searchListMethod, searchable: true, searchFilterRequired: false },
			default: '',
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'For example prog_abc',
			default: '',
		},
	] as unknown as INodePropertyMode[];
}

function locator(
	displayName: string,
	name: string,
	searchListMethod: string,
	show: { resource: string[]; operation?: string[] },
	required = true,
	description = '',
): INodeProperties {
	return {
		displayName,
		name,
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required,
		description,
		displayOptions: { show },
		modes: locatorModes(searchListMethod),
	};
}

/** A resource locator inside a collection (no `displayOptions`). */
function filterLocator(
	displayName: string,
	name: string,
	searchListMethod: string,
): INodeProperties {
	return {
		displayName,
		name,
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		modes: locatorModes(searchListMethod),
	};
}

const resourceProperty: INodeProperties = {
	displayName: 'Resource',
	name: 'resource',
	type: 'options',
	noDataExpression: true,
	options: [
		{ name: 'Connection', value: 'connection' },
		{ name: 'Conversion', value: 'conversion' },
		{ name: 'Deeplink', value: 'deeplink' },
		{ name: 'Event', value: 'event' },
		{ name: 'Goal', value: 'goal' },
		{ name: 'Link', value: 'link' },
		{ name: 'Merchant', value: 'merchant' },
		{ name: 'Note', value: 'note' },
		{ name: 'Program', value: 'program' },
		{ name: 'Report', value: 'stats' },
		{ name: 'Tag', value: 'tag' },
	],
	default: 'link',
};

function operations(
	resource: Resource,
	options: Array<{ name: string; value: string; description: string; action: string }>,
	defaultValue: string,
): INodeProperties {
	return {
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: [resource] } },
		options,
		default: defaultValue,
	};
}

const operationProperties: INodeProperties[] = [
	operations(
		'link',
		[
			{
				name: 'Create',
				value: 'create',
				description: 'Create a short link',
				action: 'Create a link',
			},
			{ name: 'Get', value: 'get', description: 'Get a link by ID', action: 'Get a link' },
			{ name: 'Get Many', value: 'getAll', description: 'Search links', action: 'Get many links' },
		],
		'create',
	),
	operations(
		'deeplink',
		[
			{
				name: 'Create',
				value: 'create',
				description: 'Make a deeplink for a program',
				action: 'Create a deeplink',
			},
		],
		'create',
	),
	operations(
		'conversion',
		[
			{
				name: 'Get',
				value: 'get',
				description: 'Get a conversion by ID',
				action: 'Get a conversion',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Search conversions',
				action: 'Get many conversions',
			},
		],
		'get',
	),
	operations(
		'program',
		[
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Search programs',
				action: 'Get many programs',
			},
		],
		'getAll',
	),
	operations(
		'merchant',
		[
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Search merchants',
				action: 'Get many merchants',
			},
		],
		'getAll',
	),
	operations(
		'stats',
		[
			{
				name: 'Get',
				value: 'get',
				description: 'Get totals and grouped rows',
				action: 'Get a stats report',
			},
		],
		'get',
	),
	operations(
		'connection',
		[
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Search connections',
				action: 'Get many connections',
			},
			{
				name: 'Sync',
				value: 'sync',
				description: 'Start a sync of a connection',
				action: 'Sync a connection',
			},
		],
		'getAll',
	),
	operations(
		'note',
		[
			{
				name: 'Create',
				value: 'create',
				description: 'Add a note to an object',
				action: 'Create a note',
			},
		],
		'create',
	),
	operations(
		'tag',
		[
			{
				name: 'Add to Object',
				value: 'addObject',
				description: 'Put a tag on objects',
				action: 'Add a tag to objects',
			},
			{ name: 'Get Many', value: 'getAll', description: 'Search tags', action: 'Get many tags' },
			{
				name: 'Remove From Object',
				value: 'removeObject',
				description: 'Take a tag off an object',
				action: 'Remove a tag from an object',
			},
		],
		'getAll',
	),
	operations(
		'goal',
		[{ name: 'Create', value: 'create', description: 'Create a goal', action: 'Create a goal' }],
		'create',
	),
	operations(
		'event',
		[{ name: 'Get Many', value: 'getAll', description: 'List events', action: 'Get many events' }],
		'getAll',
	),
];

const ids = {
	linkId: {
		displayName: 'Link ID',
		name: 'linkId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'lnk_...',
		displayOptions: { show: { resource: ['link'], operation: ['get'] } },
	},
	conversionId: {
		displayName: 'Conversion ID',
		name: 'conversionId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'conv_...',
		displayOptions: { show: { resource: ['conversion'], operation: ['get'] } },
	},
} satisfies Record<string, INodeProperties>;

function returnAllFields(resource: Resource): INodeProperties[] {
	const show = { resource: [resource], operation: ['getAll'] };
	return [
		{
			displayName: 'Return All',
			name: 'returnAll',
			type: 'boolean',
			default: false,
			description: 'Whether to return all results or only up to a given limit',
			displayOptions: { show },
		},
		{
			displayName: 'Limit',
			name: 'limit',
			type: 'number',
			default: 50,
			typeOptions: { minValue: 1 },
			description: 'Max number of results to return',
			displayOptions: { show: { ...show, returnAll: [false] } },
		},
	];
}

function filters(resource: Resource, options: INodeProperties[]): INodeProperties {
	return {
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: [resource], operation: ['getAll'] } },
		options,
	};
}

const search: INodeProperties = {
	displayName: 'Search Text',
	name: 'q',
	type: 'string',
	default: '',
	description: 'Return objects that contain this text',
};

const enumOptions = (values: string[]): Array<{ name: string; value: string }> =>
	values.map((value) => ({ name: eventLabel(value), value }));

const listProperties: INodeProperties[] = [
	...returnAllFields('link'),
	filters('link', [
		search,
		filterLocator('Program', 'program', 'searchPrograms'),
		filterLocator('Site', 'site', 'searchSites'),
		{ displayName: 'Active', name: 'active', type: 'boolean', default: true },
	]),
	...returnAllFields('conversion'),
	filters('conversion', [
		search,
		filterLocator('Program', 'program', 'searchPrograms'),
		filterLocator('Connection', 'connection', 'searchConnections'),
		{
			displayName: 'Status',
			name: 'status',
			type: 'multiOptions',
			default: [],
			options: enumOptions(['pending', 'approved', 'rejected', 'paid', 'unknown']),
		},
		{ displayName: 'Sold After', name: 'soldFrom', type: 'dateTime', default: '' },
		{ displayName: 'Sold Before', name: 'soldTo', type: 'dateTime', default: '' },
	]),
	...returnAllFields('program'),
	filters('program', [
		search,
		filterLocator('Connection', 'connection', 'searchConnections'),
		{
			displayName: 'Status',
			name: 'status',
			type: 'multiOptions',
			default: [],
			options: enumOptions(['joined', 'pending', 'rejected', 'not_joined', 'suspended']),
		},
	]),
	...returnAllFields('merchant'),
	filters('merchant', [search]),
	...returnAllFields('connection'),
	filters('connection', [
		search,
		{
			displayName: 'Status',
			name: 'status',
			type: 'multiOptions',
			default: [],
			options: enumOptions(['draft', 'active', 'needs_attention', 'paused', 'disabled']),
		},
	]),
	...returnAllFields('tag'),
	filters('tag', [search]),
	...returnAllFields('event'),
	filters('event', [
		search,
		{
			displayName: 'Event Types',
			name: 'types',
			type: 'multiOptions',
			default: [],
			options: ALL_EVENT_TYPES.map((type) => ({ name: eventLabel(type), value: type })),
			description: 'Return only events of these types',
		},
		{
			displayName: 'Include Historic Events',
			name: 'includeHistoric',
			type: 'boolean',
			default: false,
			description:
				'Whether to return events from the first sync of a connection. By default these events are not returned.',
		},
		{ displayName: 'Created After', name: 'createdFrom', type: 'dateTime', default: '' },
		{ displayName: 'Created Before', name: 'createdTo', type: 'dateTime', default: '' },
	]),
];

const createFields: INodeProperties[] = [
	// Link
	{
		displayName: 'Destination',
		name: 'destination',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'https://shop.example.com/product',
		description: 'The page that the visitor reaches',
		displayOptions: { show: { resource: ['link'], operation: ['create'] } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['link'], operation: ['create'] } },
		options: [
			filterLocator('Program', 'program', 'searchPrograms'),
			filterLocator('Site', 'site', 'searchSites'),
			{
				displayName: 'Active',
				name: 'active',
				type: 'boolean',
				default: true,
				description: 'Whether the link redirects. A paused link does not redirect.',
			},
		],
	},
	ids.linkId,
	ids.conversionId,
	// Deeplink
	locator('Program', 'program', 'searchPrograms', {
		resource: ['deeplink'],
		operation: ['create'],
	}),
	{
		displayName: 'URL',
		name: 'url',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'https://shop.example.com/product',
		description: 'The page of the merchant that the link opens',
		displayOptions: { show: { resource: ['deeplink'], operation: ['create'] } },
	},
	{
		displayName: 'Save as Short Link',
		name: 'save',
		type: 'boolean',
		default: false,
		description: 'Whether to save the deeplink as a short link',
		displayOptions: { show: { resource: ['deeplink'], operation: ['create'] } },
	},
	// Note
	{
		displayName: 'Subject ID',
		name: 'subject',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'conv_...',
		description: 'The ID of the object that gets the note',
		displayOptions: { show: { resource: ['note'], operation: ['create'] } },
	},
	{
		displayName: 'Text',
		name: 'body',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		description: 'The text of the note, in Markdown',
		displayOptions: { show: { resource: ['note'], operation: ['create'] } },
	},
	// Goal
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['goal'], operation: ['create'] } },
	},
	{
		displayName: 'Metric',
		name: 'metric',
		type: 'options',
		default: 'commission',
		options: [
			{ name: 'Commission', value: 'commission' },
			{ name: 'Conversions', value: 'conversions' },
		],
		displayOptions: { show: { resource: ['goal'], operation: ['create'] } },
	},
	{
		displayName: 'Period',
		name: 'period',
		type: 'options',
		default: 'month',
		options: [
			{ name: 'Month', value: 'month' },
			{ name: 'Quarter', value: 'quarter' },
			{ name: 'Year', value: 'year' },
		],
		displayOptions: { show: { resource: ['goal'], operation: ['create'] } },
	},
	{
		displayName: 'Target',
		name: 'target',
		type: 'number',
		required: true,
		default: 1000,
		typeOptions: { minValue: 0 },
		description: 'The target for one period. It must be above 0.',
		displayOptions: { show: { resource: ['goal'], operation: ['create'] } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['goal'], operation: ['create'] } },
		options: [
			{
				displayName: 'Currency',
				name: 'currency',
				type: 'string',
				default: '',
				placeholder: 'EUR',
				description: 'The currency of a commission target. Leave empty for the workspace currency.',
			},
			{
				displayName: 'Scope',
				name: 'scope_type',
				type: 'options',
				default: 'workspace',
				options: [
					{ name: 'Workspace', value: 'workspace' },
					{ name: 'Merchant', value: 'merchant' },
					{ name: 'Network', value: 'network' },
				],
			},
			{
				displayName: 'Scope ID',
				name: 'scope_id',
				type: 'string',
				default: '',
				description: 'The ID of the merchant or the network. Needed for these two scopes.',
			},
		],
	},
	// Connection sync
	locator('Connection', 'connection', 'searchConnections', {
		resource: ['connection'],
		operation: ['sync'],
	}),
	{
		displayName: 'Sync Kind',
		name: 'kind',
		type: 'options',
		default: 'incremental',
		options: [
			{ name: 'Backfill', value: 'backfill', description: 'The history' },
			{ name: 'Deals', value: 'deals', description: 'The deals and the coupons' },
			{ name: 'Incremental', value: 'incremental', description: 'The last days' },
			{ name: 'Payouts', value: 'payouts', description: 'The payouts and the balance' },
			{ name: 'Programs', value: 'programs' },
			{ name: 'Resync', value: 'resync', description: 'The rolling window of the network' },
		],
		displayOptions: { show: { resource: ['connection'], operation: ['sync'] } },
	},
	{
		displayName: 'From',
		name: 'from',
		type: 'dateTime',
		default: '',
		description: 'The start of the history. Leave empty for the default.',
		displayOptions: { show: { resource: ['connection'], operation: ['sync'], kind: ['backfill'] } },
	},
	// Tags
	locator('Tag', 'tag', 'searchTags', {
		resource: ['tag'],
		operation: ['addObject', 'removeObject'],
	}),
	{
		displayName: 'Object IDs',
		name: 'objectIds',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'conv_..., lnk_...',
		description: 'The IDs of the objects, separated by commas. Use 100 at most.',
		displayOptions: { show: { resource: ['tag'], operation: ['addObject'] } },
	},
	{
		displayName: 'Object ID',
		name: 'objectId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'conv_...',
		displayOptions: { show: { resource: ['tag'], operation: ['removeObject'] } },
	},
];

const statsFields: INodeProperties[] = [
	{
		displayName: 'Group By',
		name: 'groupBy',
		type: 'multiOptions',
		default: [],
		options: [
			'day',
			'week',
			'month',
			'hour',
			'weekday',
			'network',
			'program',
			'merchant',
			'site',
			'country',
			'device',
			'status',
			'page',
			'link',
			'subid',
			'referrer_domain',
			'browser',
			'os',
			'utm_source',
			'utm_medium',
			'utm_campaign',
			'agent',
		].map((value) => ({ name: eventLabel(value), value })),
		description:
			'How to group the rows. Choose 2 values at most. Choose only one of day, week and month. With no group, the node returns the totals.',
		displayOptions: { show: { resource: ['stats'], operation: ['get'] } },
	},
	{
		displayName: 'From Date',
		name: 'dateFrom',
		type: 'dateTime',
		default: '',
		description: 'The first day of the period',
		displayOptions: { show: { resource: ['stats'], operation: ['get'] } },
	},
	{
		displayName: 'To Date',
		name: 'dateTo',
		type: 'dateTime',
		default: '',
		description: 'The last day of the period',
		displayOptions: { show: { resource: ['stats'], operation: ['get'] } },
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['stats'], operation: ['get'] } },
		options: [
			filterLocator('Connection', 'connection', 'searchConnections'),
			filterLocator('Program', 'program', 'searchPrograms'),
			filterLocator('Site', 'site', 'searchSites'),
			{
				displayName: 'Currency',
				name: 'currency',
				type: 'string',
				default: '',
				placeholder: 'EUR',
			},
			{
				displayName: 'Date Field',
				name: 'date_field',
				type: 'options',
				default: 'sold_at',
				options: [
					{ name: 'Clicked At', value: 'clicked_at' },
					{ name: 'Paid At', value: 'paid_at' },
					{ name: 'Sold At', value: 'sold_at' },
					{ name: 'Updated At', value: 'updated_at' },
				],
			},
		],
	},
];

export const actionProperties: INodeProperties[] = [
	resourceProperty,
	...operationProperties,
	...createFields,
	...statsFields,
	...listProperties,
];
