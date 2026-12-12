<p align="center">
  <a href="https://afffast.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/afffast/n8n-nodes-afffast/main/nodes/AffFast/afffast.dark.svg">
      <img src="https://raw.githubusercontent.com/afffast/n8n-nodes-afffast/main/nodes/AffFast/afffast.svg" alt="AffFast" width="88" height="88">
    </picture>
  </a>
</p>

<h1 align="center">AffFast nodes for n8n</h1>

<p align="center">
  Start n8n workflows from your affiliate data. Make links, read conversions and get stats from all your affiliate networks with one API.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/n8n-nodes-afffast"><img src="https://img.shields.io/npm/v/n8n-nodes-afffast?color=107a5a&label=npm" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/n8n-nodes-afffast"><img src="https://img.shields.io/npm/dm/n8n-nodes-afffast?color=107a5a" alt="npm downloads"></a>
  <a href="https://github.com/afffast/n8n-nodes-afffast/actions/workflows/ci.yml"><img src="https://github.com/afffast/n8n-nodes-afffast/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-107a5a" alt="MIT license"></a>
  <a href="https://docs.n8n.io/integrations/community-nodes/"><img src="https://img.shields.io/badge/n8n-community%20node-ea4b71" alt="n8n community node"></a>
</p>

<p align="center">
  <a href="https://docs.afffast.com/docs/automation/n8n"><b>Docs</b></a> ·
  <a href="https://afffast.com/integrations/n8n">Website</a> ·
  <a href="https://docs.afffast.com/reference">API reference</a> ·
  <a href="https://github.com/afffast/n8n-nodes-afffast/issues/new/choose">Report a problem</a>
</p>

---

[AffFast](https://afffast.com) syncs the conversions, clicks, payouts and programs of your affiliate networks into one API. This package adds two nodes to n8n:

| Node                | What it does                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **AffFast Trigger** | Starts a workflow when an event occurs in AffFast, for example a new conversion, a status change or a failed sync.              |
| **AffFast**         | Makes links and deeplinks, reads conversions, programs and merchants, gets stats, starts syncs, and adds notes, tags and goals. |

**Highlights**

- **Sign in with OAuth.** No API key to copy. Choose a workspace and `read` or `write` access in AffFast.
- **Signed webhooks.** The trigger checks the [Standard Webhooks](https://www.standardwebhooks.com/) signature of each delivery.
- **Full pagination.** **Return All** reads all pages for you.
- **AI agent ready.** An n8n AI agent can use the AffFast node as a tool.
- **No runtime dependencies.** The only peer dependency is `n8n-workflow`.

## Contents

- [Requirements](#requirements)
- [Install](#install)
- [Connect your AffFast account](#connect-your-afffast-account)
- [AffFast Trigger](#afffast-trigger)
- [AffFast node](#afffast-node)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [Contributing, security and support](#contributing-security-and-support)

## Requirements

- An AffFast workspace on a plan with automation apps (Pro, Business or a trial).
- The workspace setting **Automation apps** is on (the default).
- n8n Cloud, or a self-hosted n8n with an `https` address.

## Install

**n8n Cloud and self-hosted n8n**

1. In n8n, open **Settings > Community Nodes**.
2. Select **Install**.
3. Enter `n8n-nodes-afffast`.
4. Accept the risk note and select **Install**.

**Self-hosted n8n with npm**

```sh
cd ~/.n8n/nodes
npm install n8n-nodes-afffast
```

Restart n8n after the install.

## Connect your AffFast account

The package has one credential: **AffFast OAuth2 API**. It uses OAuth 2.0 with PKCE and has no client secret.

### n8n Cloud

1. Make a credential **AffFast OAuth2 API**. Keep the default **Client ID**.
2. Select **Connect**.
3. Sign in to AffFast. Choose a workspace and `read` or `write` access.

### Self-hosted n8n

Each self-hosted n8n has its own redirect URL (`<your n8n URL>/rest/oauth2-credential/callback`). So it needs its own client ID.

1. In AffFast, an owner or an admin opens the organization settings, section **Self-hosted n8n**.
2. Add the address of your n8n (for example `https://n8n.example.com`). AffFast shows the client ID.
3. In n8n, make a credential **AffFast OAuth2 API**. Paste the client ID in **Client ID**.
4. Select **Connect**.

A client works only for the workspaces of the organization that made it. The other owners and admins of the organization get an email when a person adds or deletes a client.

<details>
<summary><b>A local n8n (localhost)</b></summary>

AffFast accepts only an `https` address, also for `localhost`. Put a local n8n behind `https` first:

1. Start a tunnel to port 5678, for example:

   ```sh
   cloudflared tunnel --url http://localhost:5678
   # or
   ngrok http 5678
   ```

2. Start n8n with `N8N_EDITOR_BASE_URL` and `WEBHOOK_URL` set to the address of the tunnel.
3. Add that address in AffFast.

A free tunnel can get a new address when it starts again. Then add the new address in AffFast and update the client ID in n8n.

</details>

Keep **API Base URL** as `https://api.afffast.com`.

## AffFast Trigger

The trigger makes a webhook endpoint in AffFast when you activate the workflow. It deletes the endpoint when you deactivate the workflow. The endpoint has the description `n8n: <workflow name>`.

**Events.** Choose one or more event types, or **Any Event Type**. The list shows the most used types first. **Options > Additional Event Names or IDs** has all other types (45 in total).

The output is the event, as the AffFast API sends it:

```json
{
	"id": "evt_...",
	"object": "event",
	"type": "conversion.created",
	"created_at": "2026-12-12T08:00:00Z",
	"api_version": "...",
	"historic": false,
	"data": { "object": {} }
}
```

<details>
<summary><b>How the trigger checks each delivery</b></summary>

- AffFast signs each delivery with the [Standard Webhooks](https://www.standardwebhooks.com/) scheme (HMAC-SHA256).
- The trigger gets the signing secret (`whsec_...`) when it makes the endpoint. It keeps the secret in the static data of the node.
- The trigger compares the signatures in constant time. One match of the `v1,<signature>` entries in `webhook-signature` is sufficient.
- The trigger refuses a timestamp that is more than 5 minutes from the time of the server.
- A bad or missing signature gets `401`, and the workflow does not start.

</details>

**Test runs.** A test run uses a different webhook URL. The trigger makes a second endpoint for the test and deletes it when the test ends.

## AffFast node

| Resource   | Operations                                  |
| ---------- | ------------------------------------------- |
| Connection | Get Many, Sync                              |
| Conversion | Get, Get Many                               |
| Deeplink   | Create                                      |
| Event      | Get Many (filter by type)                   |
| Goal       | Create                                      |
| Link       | Create, Get, Get Many                       |
| Merchant   | Get Many                                    |
| Note       | Create                                      |
| Program    | Get Many                                    |
| Report     | Get (stats, with an optional group)         |
| Tag        | Get Many, Add to Object, Remove From Object |

- **Get Many** has **Return All** and **Limit**. **Return All** reads all pages (100 objects for each call). The search text is a filter.
- **Event > Get Many** does not include the events of the first sync of a connection. Turn on **Include Historic Events** to get them.
- **Report** gives one item for each row when you choose a group. Without a group, it gives the totals.
- The lists of connections, programs, sites and tags are searchable. You can also give an ID or an expression.
- An API error becomes a node error with the message, the code and the request ID of the API.

**Other API operations.** Use the n8n **HTTP Request** node with **Authentication > Predefined Credential Type** and the credential **AffFast OAuth2 API**. The [API reference](https://docs.afffast.com/reference) has all operations.

## Troubleshooting

| Problem                                        | Cause and fix                                                                                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| The sign-in fails                              | The plan of the organization has no automation apps, or the workspace setting **Automation apps** is off.                            |
| A self-hosted n8n gets an error at the sign-in | The client ID is from a different n8n address, or the address is not `https`. Add the exact address of your n8n in AffFast.          |
| The trigger refuses each delivery with `401`   | The signing secret of the endpoint was rotated in AffFast. Deactivate the workflow and activate it again. This makes a new endpoint. |
| The trigger cannot make its endpoint (`400`)   | The webhook URL of your n8n is not allowed. On a self-hosted n8n, set `WEBHOOK_URL` to the `https` address of your n8n.              |

## Development

```sh
npm ci
npm run build
npm run lint   # the n8n Cloud lint rules (strict)
npm test
```

- `npx @n8n/scan-community-package .` scans the built package. n8n uses this scan for the verification.
- To load the nodes in n8n, build first. Then run:

  ```sh
  docker run -p 5678:5678 -e N8N_LISTEN_ADDRESS=0.0.0.0 -v "$PWD/dist:/home/node/.n8n/custom/n8n-nodes-afffast:ro" docker.n8n.io/n8nio/n8n
  ```

- The test `test/openapi.test.ts` checks each operation and each event type that the nodes use against the OpenAPI file of the AffFast API.

This repository is a mirror. The AffFast team develops the package in its main repository and copies each release here. Each release on npm comes from the GitHub Actions workflow of this repository, with an [npm provenance statement](https://docs.npmjs.com/generating-provenance-statements).

## Contributing, security and support

- **Contributing:** read [CONTRIBUTING.md](CONTRIBUTING.md).
- **Security:** do not open a public issue. Read [SECURITY.md](SECURITY.md).
- **Support:** write to [support@afffast.com](mailto:support@afffast.com) or read the [docs](https://docs.afffast.com/docs/automation/n8n).
- **Changes:** read [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE) © AffFast
