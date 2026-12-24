# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 2.0.x   | :white_check_mark: |
| < 2.0   | :x:                |

## Reporting a Vulnerability

If you discover a security vulnerability in Praxis, please report it privately.

1. **Do not** open a public issue.
2. Message the maintainer through the contact links on [the maintainer's GitHub profile](https://github.com/AngelP17) with a clear description of the vulnerability.
3. Allow reasonable time for response before any public disclosure.

## Security Measures

- Production web dependencies are audited with `pnpm audit --prod` and Python dependencies with `pip-audit` in CI
- CI, the Docker images and the release build install Python packages from hash-locked files in `requirements/`
- GitHub Actions and Docker base images are pinned to exact versions
- CodeQL and OpenSSF Scorecard scan the repository
- Secret scanning via TruffleHog on every push
- No secrets or credentials are committed to the repository
- Authentication uses JWT with rotating tokens
- All replay artifacts are checksummed for integrity
