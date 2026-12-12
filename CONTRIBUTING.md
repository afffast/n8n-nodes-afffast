# Contributing

Thank you for your help with the AffFast nodes for n8n.

## How this repository works

This repository is a mirror. The AffFast team develops the package in its main repository and copies each release here. So we do not merge pull requests here directly. We apply each accepted change in the main repository, and it comes back here with the next release. We give credit to you in the changelog.

## Report a problem

1. Search the [issues](https://github.com/afffast/n8n-nodes-afffast/issues) first.
2. Open a [bug report](https://github.com/afffast/n8n-nodes-afffast/issues/new?template=bug_report.yml). Give the versions of n8n and of the package, the steps and the error.
3. Remove each secret before you send: access tokens, client IDs of a self-hosted n8n, webhook secrets (`whsec_...`) and personal data.

Do not report a security problem in a public issue. Read [SECURITY.md](SECURITY.md).

## Ask for a feature

Open a [feature request](https://github.com/afffast/n8n-nodes-afffast/issues/new?template=feature_request.yml). Tell us the workflow that you want to make. The AffFast API has more operations than the node. Many of them work now with the HTTP Request node and the credential **AffFast OAuth2 API**.

## Make a pull request

1. Open an issue first for a large change.
2. Make the change on a branch of your fork.
3. Run the checks:

   ```sh
   npm ci
   npm run build
   npm run lint
   npm test
   ```

4. Do not change `eslint.config.mjs`. The lint rules are the rules of n8n Cloud.
5. Keep the package free of runtime dependencies. n8n verifies only packages with no runtime dependencies.
6. Open the pull request and fill in the template.

By sending a contribution, you agree that it is under the [MIT license](LICENSE) of this package.
