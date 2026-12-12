# Security model and deployment checklist

Anime Moon Night uses defense in depth. This document describes the controls in the self-hosted deployment; it is not a claim that any internet-facing service is impossible to compromise.

## Included controls

- Caddy is the only service publishing public ports 80/443. The application, mailer and MinIO API use the private Compose network; the MinIO console is bound to 127.0.0.1:9001.
- The standalone Node process runs as the unprivileged `node` user after preparing the persistent data directory.
- HTTPS is terminated by Caddy with automatic certificate management. Caddy and the Node boundary add HSTS, anti-framing, MIME-sniffing, referrer and browser capability headers.
- Login and registration have per-client in-memory throttles (10 login attempts per 15 minutes; 5 registrations per hour). The limiter is process-local and resets on restart; use an upstream WAF/reverse-proxy rate limiter for multi-instance or high-traffic deployments.
- The Node boundary rejects declared request bodies larger than 55 MiB. Upload handlers also enforce their own media rules; do not remove those checks.
- Passwords are stored as salted PBKDF2-SHA-256 hashes, never plaintext. Session tokens are random and only their SHA-256 digests are stored.
- Internal mailer calls require a dedicated bearer token; SMTP credentials and translation keys remain server-side.
- MinIO is configured with anonymous access disabled. Keep its API and console private.
- Private configuration and backups are mode-restricted by the launcher. Backups must be encrypted and copied off-server.

## Required operator actions

1. Use a supported Linux distribution and keep the OS, Docker Engine, Compose plugin and container images patched.
2. Use a unique domain and a valid ACME email. Permit inbound TCP 80/443 only; do not expose 8787, 3000, 9000 or 9001 to the public internet.
3. Replace every example secret with a unique random value of at least 32 bytes. Never reuse SMTP, MinIO, mailer and internal API credentials.
4. Keep `.env`, `.launcher-auth`, database files, MinIO data, migration exports and backups out of Git, web roots and public file shares.
5. Configure SMTP with TLS and publish SPF, DKIM and DMARC records for the sender domain.
6. Restrict SSH to key-based access, disable password-based root SSH where practical, enable a host firewall and install security updates.
7. Monitor logs and disk space. Test database + media restores on a separate environment regularly.
8. Rotate secrets immediately if the server, repository, backups or administrator workstation may have been exposed.

## Current limitations

- The application uses bearer-token sessions; keep tokens private and use HTTPS. Do not add cookie-based authentication without CSRF protection and secure cookie settings.
- The built-in authentication limiter is process-local, not a distributed abuse-prevention system. Put a reputable WAF or edge rate limiter in front of production traffic when available.
- Security headers are defense in depth, not a substitute for dependency auditing, penetration testing, backups or careful access control.
- No automatic intrusion detection, malware scanning, DDoS scrubbing or managed firewall is included by this repository alone. These depend on the VPS provider or separately configured services.
- Review dependency updates and run a security audit before each production release. Never paste secrets into issue reports or chat logs.
