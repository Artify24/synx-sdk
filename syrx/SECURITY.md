# Security Policy

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues.

Instead, email the maintainers privately at **syrx24@gmail.com** with:

- A clear description of the vulnerability and its impact.
- Minimal reproduction steps or a proof of concept.
- The version of `syrx-security-sdk` and Python you tested on.

We will acknowledge receipt as soon as possible and coordinate a fix and disclosure timeline with you.

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `2.2.x` | Yes       |
| `< 2.2` | No        |

## Safe Usage Notes

- Never commit `.env` files, API keys, or Ed25519 private keys to issues or pull requests.
- Verify downloaded model weights using `syrx-download-models` (SHA-256 manifest checks are enabled by default).
