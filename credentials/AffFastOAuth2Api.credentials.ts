import type { ICredentialType, INodeProperties } from 'n8n-workflow';

/**
 * The OAuth client of the AffFast app on n8n Cloud. The AffFast team replaces this placeholder with the
 * real client ID before the first release. A self-hosted n8n uses its own client: an AffFast owner or
 * admin makes it in the settings of the organization, Self-hosted n8n.
 */
export const AFFFAST_N8N_CLIENT_ID = 'AFFFAST_N8N_CLIENT_ID';

export class AffFastOAuth2Api implements ICredentialType {
	name = 'affFastOAuth2Api';

	extends = ['oAuth2Api'];

	displayName = 'AffFast OAuth2 API';

	documentationUrl = 'https://docs.afffast.com/docs/automation/n8n';

	icon = {
		light: 'file:../nodes/AffFast/afffast.svg',
		dark: 'file:../nodes/AffFast/afffast.dark.svg',
	} as const;

	// The client is public: it has no secret and uses PKCE. n8n Cloud redirects to
	// https://oauth.n8n.cloud/oauth2/callback. A self-hosted n8n redirects to
	// <n8n URL>/rest/oauth2-credential/callback, so it needs its own client ID.
	// There is no API key credential: a key would get around the plan gate of the automation apps.
	properties: INodeProperties[] = [
		{
			displayName: 'Grant Type',
			name: 'grantType',
			type: 'hidden',
			default: 'pkce',
		},
		{
			displayName: 'Authorization URL',
			name: 'authUrl',
			type: 'hidden',
			default: 'https://app.afffast.com/api/auth/oauth2/authorize',
			required: true,
		},
		{
			displayName: 'Access Token URL',
			name: 'accessTokenUrl',
			type: 'hidden',
			default: 'https://app.afffast.com/api/auth/oauth2/token',
			required: true,
		},
		{
			displayName: 'Client ID',
			name: 'clientId',
			type: 'string',
			default: AFFFAST_N8N_CLIENT_ID,
			required: true,
			description:
				'Keep the default on n8n Cloud. On a self-hosted n8n, enter the client ID from the AffFast organization settings, Self-hosted n8n.',
		},
		{
			displayName: 'Client Secret',
			name: 'clientSecret',
			type: 'hidden',
			typeOptions: { password: true },
			default: '',
		},
		{
			displayName: 'Scope',
			name: 'scope',
			type: 'hidden',
			default: 'api offline_access',
		},
		{
			displayName: 'Auth URI Query Parameters',
			name: 'authQueryParameters',
			type: 'hidden',
			default: '',
		},
		{
			displayName: 'Authentication',
			name: 'authentication',
			type: 'hidden',
			default: 'body',
		},
		{
			displayName: 'API Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://api.afffast.com',
			description: 'Change this value only for a test server',
		},
	];
}
