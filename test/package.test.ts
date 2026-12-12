import { describe, expect, it } from 'vitest';

import licenseText from '../LICENSE?raw';
import packageJson from '../package.json';
import { AffFast } from '../nodes/AffFast/AffFast.node';
import { AffFastTrigger } from '../nodes/AffFastTrigger/AffFastTrigger.node';
import affFastCodex from '../nodes/AffFast/AffFast.node.json';
import affFastTriggerCodex from '../nodes/AffFastTrigger/AffFastTrigger.node.json';
import {
	AFFFAST_N8N_CLIENT_ID,
	AffFastOAuth2Api,
} from '../credentials/AffFastOAuth2Api.credentials';

// The page of the docs site. afffast.com/docs/... gives a 404 (issue #1428).
const DOCS_URL = 'https://docs.afffast.com/docs/automation/n8n';

const sourceFiles = Object.keys(import.meta.glob('../{nodes,credentials}/**/*.ts'));
const pkg = packageJson as unknown as {
	name: string;
	license: string;
	keywords: string[];
	private?: boolean;
	dependencies?: Record<string, string>;
	peerDependencies: Record<string, string>;
	repository: { type: string; url: string };
	n8n: { n8nNodesApiVersion: number; strict: boolean; nodes: string[]; credentials: string[] };
};

describe('package.json', () => {
	it('follows the rules for a community node package', () => {
		expect(pkg.name).toBe('n8n-nodes-afffast');
		expect(pkg.license).toBe('MIT');
		expect(pkg.keywords).toContain('n8n-community-node-package');
		expect(pkg.private).toBeUndefined();
		expect(pkg.dependencies).toBeUndefined();
		expect(Object.keys(pkg.peerDependencies)).toEqual(['n8n-workflow']);
		expect(pkg.n8n).toMatchObject({ n8nNodesApiVersion: 1, strict: true });
		// The public mirror publishes the package with npm provenance, so the repository must be the mirror (issue #1343).
		expect(pkg.repository).toEqual({
			type: 'git',
			url: 'git+https://github.com/afffast/n8n-nodes-afffast.git',
		});
	});

	it('lists the node and credential files, which have a source file', () => {
		for (const file of [...pkg.n8n.nodes, ...pkg.n8n.credentials]) {
			const source = `../${file.replace(/^dist\//, '').replace(/\.js$/, '.ts')}`;
			expect(sourceFiles, source).toContain(source);
		}
		expect(pkg.n8n.nodes).toHaveLength(2);
		expect(pkg.n8n.credentials).toEqual(['dist/credentials/AffFastOAuth2Api.credentials.js']);
	});

	it('has a LICENSE file', () => {
		expect(licenseText).toContain('MIT License');
	});
});

describe('the credentials', () => {
	it('uses a public OAuth2 client with PKCE', () => {
		const credential = new AffFastOAuth2Api();
		const value = (name: string) => credential.properties.find((p) => p.name === name)?.default;
		expect(credential.extends).toEqual(['oAuth2Api']);
		expect(value('grantType')).toBe('pkce');
		expect(value('authUrl')).toBe('https://app.afffast.com/api/auth/oauth2/authorize');
		expect(value('accessTokenUrl')).toBe('https://app.afffast.com/api/auth/oauth2/token');
		expect(value('scope')).toBe('api offline_access');
		expect(value('authentication')).toBe('body');
		expect(value('clientSecret')).toBe('');
		expect(value('clientId')).toBe(AFFFAST_N8N_CLIENT_ID);
		expect(value('baseUrl')).toBe('https://api.afffast.com');
		expect(credential.documentationUrl).toBe(DOCS_URL);
	});

	it('shows the Client ID, so that a self-hosted n8n can use its own client', () => {
		const field = new AffFastOAuth2Api().properties.find((p) => p.name === 'clientId');
		expect(field?.type).toBe('string');
		expect(field?.required).toBe(true);
	});
});

describe('the nodes', () => {
	it('accept only the OAuth2 credential, with no API key option (issue #1342)', () => {
		for (const node of [new AffFast(), new AffFastTrigger()]) {
			expect(node.description.credentials).toEqual([{ name: 'affFastOAuth2Api', required: true }]);
			expect(node.description.properties.find((p) => p.name === 'authentication')).toBeUndefined();
			expect(
				node.description.properties.find((p) => p.name === 'resource' || p.name === 'events'),
			).toBeDefined();
		}
	});

	it('link to the docs page of the package', () => {
		for (const codex of [affFastCodex, affFastTriggerCodex]) {
			expect(codex.resources).toEqual({
				credentialDocumentation: [{ url: DOCS_URL }],
				primaryDocumentation: [{ url: DOCS_URL }],
			});
		}
	});

	it('has each resource with its operations', () => {
		const properties = new AffFast().description.properties;
		const resources = properties.find((p) => p.name === 'resource');
		const names = (resources?.options as Array<{ value: string }>).map((o) => o.value);
		expect(names).toEqual([
			'connection',
			'conversion',
			'deeplink',
			'event',
			'goal',
			'link',
			'merchant',
			'note',
			'program',
			'stats',
			'tag',
		]);
		for (const resource of names) {
			const operation = properties.find(
				(p) => p.name === 'operation' && p.displayOptions?.show?.resource?.includes(resource),
			);
			expect(operation, resource).toBeDefined();
		}
	});
});
