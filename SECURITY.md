# Security & Privacy Policy — Arzi

Arzi is designed from the ground up for Indian citizens drafting formal civic petitions, with strict privacy-by-design and defense-in-depth safeguards.

## Privacy-by-Design

- **No Server-Side Database**: Arzi does not store citizen petitions, transcripts, names, addresses, or audio recordings on any server. Saved applications and settings remain strictly on the user's own device (`localStorage`).
- **No Sensitive Personal Identifiers**: System prompts and UI guardrails explicitly prohibit requesting full Aadhaar numbers, bank account numbers, debit/credit card numbers, or OTPs.
- **No Fact Fabrication**: Every AI-drafted letter passes through a server-side grounding validator (`src/utils/letterGrounding.js`) that replaces any unsupported claim, visit, date, or amount with a visible `[bracketed placeholder]`.

## Application Security Controls

- **Server-Side API Key Isolation**: `GEMINI_API_KEY` is read exclusively from server environment variables (`process.env`). Client-supplied key headers are ignored and never exposed in browser bundles.
- **API Rate Limiting**: `/api/gemini`, `/api/tts`, and `/api/pdf` enforce per-IP sliding-window rate limits with standard `RateLimit-*` and `Retry-After` headers.
- **Strict Input Validation & Bounds**: Request modes, language codes, message counts, text lengths, and base64 audio payloads are strictly validated and bounded before processing.
- **Hardened HTTP Headers**: Express disables `X-Powered-By` and sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), geolocation=(), payment=(), microphone=(self)`.
- **Safe Error Handling**: Upstream errors are logged server-side while 5xx responses return sanitized, citizen-friendly messages without exposing internal traces or provider details.
- **Zero Unsafe DOM Injection**: The frontend uses React's automatic escaping exclusively, with zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or shell execution paths.
- **Non-Root Container Runtime**: The production `Dockerfile` runs as the unprivileged `node` user with a built-in `/api/health` check.

## Reporting a Vulnerability

If you discover a security issue, please open a private security advisory in the repository or contact the maintainers directly. Please avoid disclosing unpatched vulnerabilities publicly until a fix is released.
