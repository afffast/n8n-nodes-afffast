# Security policy

## Report a vulnerability

Do not open a public issue for a security problem.

- **Preferred:** use [private vulnerability reporting](https://github.com/afffast/n8n-nodes-afffast/security/advisories/new) of GitHub.
- **Or:** send an email to [support@afffast.com](mailto:support@afffast.com) with the subject "Security".

Give the version of the package, the steps to make the problem occur and its effect. We reply within 3 working days. We tell you when we release a fix, and we give credit to you if you want it.

## Supported versions

We fix security problems in the newest version on npm. Update to it before you report a problem.

## Scope

This policy is for the code of this package: the trigger, the node and the credential. For a problem in the AffFast service (app.afffast.com or api.afffast.com), use the email address above.

## How the package protects your data

- The credential uses OAuth 2.0 with PKCE. The package keeps no password and no client secret.
- The trigger checks the Standard Webhooks signature of each delivery in constant time, and refuses old timestamps.
- Each release on npm comes from the GitHub Actions workflow of this repository, with an npm provenance statement.
