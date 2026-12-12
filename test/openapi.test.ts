import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import { ALL_EVENT_TYPES, ANY_EVENT, CURATED_EVENT_TYPES } from '../nodes/shared/eventTypes';
import { OPERATIONS } from '../nodes/shared/operations';

interface Document {
	paths: Record<string, Record<string, { operationId?: string } | undefined>>;
	components: { schemas: Record<string, { enum?: string[] }> };
}

// In the monorepo the test reads the real contract. The turbo task `test` names this file in its `inputs`.
// In the public mirror repo (docs/ops/automation-apps.md) the mirror job copies the same file to
// `test/fixtures/openapi.yaml`. A glob finds the file that exists, so the test needs no node:fs.
const sources = {
	...import.meta.glob('../../../spec/openapi/openapi.yaml', {
		query: '?raw',
		import: 'default',
		eager: true,
	}),
	...import.meta.glob('./fixtures/openapi.yaml', { query: '?raw', import: 'default', eager: true }),
};
const [openapiText] = Object.values(sources) as string[];
if (openapiText === undefined) {
	throw new Error(
		'No OpenAPI file: use ../../../spec/openapi/openapi.yaml or test/fixtures/openapi.yaml',
	);
}
const document = parse(openapiText) as Document;

describe('the OpenAPI document', () => {
	it.each(Object.values(OPERATIONS))(
		'has the operation $operationId with $method $path',
		({ operationId, method, path }) => {
			const operation = document.paths[path]?.[method.toLowerCase()];
			expect(operation?.operationId).toBe(operationId);
		},
	);

	it('has the event types of the trigger node', () => {
		const enumValues = document.components.schemas.WebhookEventType?.enum ?? [];
		expect(enumValues).toContain(ANY_EVENT);
		expect([...ALL_EVENT_TYPES].sort()).toEqual(enumValues.filter((t) => t !== ANY_EVENT).sort());
		for (const type of CURATED_EVENT_TYPES) expect(ALL_EVENT_TYPES).toContain(type);
	});

	it('has the event types of the events list', () => {
		const eventTypes = document.components.schemas.EventType?.enum ?? [];
		expect([...ALL_EVENT_TYPES].sort()).toEqual([...eventTypes].sort());
	});
});
