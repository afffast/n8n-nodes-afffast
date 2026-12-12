# Changelog

All notable changes to this package are in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The versions follow [Semantic Versioning](https://semver.org/).

## [0.1.0] - Unreleased

The first version.

### Added

- **AffFast Trigger** node. It starts a workflow on AffFast events (45 event types). It makes and deletes its webhook endpoint and checks the Standard Webhooks signature of each delivery.
- **AffFast** node with the resources Connection, Conversion, Deeplink, Event, Goal, Link, Merchant, Note, Program, Report and Tag. It can be a tool of an n8n AI agent.
- **AffFast OAuth2 API** credential. It uses OAuth 2.0 with PKCE, for n8n Cloud and for a self-hosted n8n.

[0.1.0]: https://github.com/afffast/n8n-nodes-afffast/releases/tag/v0.1.0
