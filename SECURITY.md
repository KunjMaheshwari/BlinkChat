# Security Policy

## Reporting a vulnerability

Do not open a public issue for a suspected vulnerability. Use GitHub's private vulnerability
reporting feature for this repository if enabled, or contact the repository owner privately.
Include affected component, reproduction steps, impact assessment, and relevant logs without
secrets or personal data.

## Supported versions

The active `main` branch is supported. Releases do not currently have a formal support matrix.

## Security configuration

Firebase web configuration is not a secret. Security is enforced by Firebase Authentication,
Firestore rules, Storage rules, input validation, and deployment headers. Never commit service
account private keys or admin credentials.
