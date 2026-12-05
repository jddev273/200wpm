# Security Policy

## Scope

200 WPM is a static client-side web application with no server-side user accounts or backend database. Security concerns primarily involve:

- Cross-site scripting (XSS) via shared challenge/test URLs (`?test=`, `#ghost=`, `#duel=`) or imported backup/history files (`Monkeytype` CSV/JSON, `TypeRacer` CSV/JSON, 200 WPM JSON backups)
- Prototype pollution or unsafe object deserialization during backup import
- Integrity of static headers and third-party script loading

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report vulnerabilities privately via:

- GitHub Security Advisories (**Security → Advisories → Report a vulnerability**), or
- Email: `feedback@200wpm.com` with `[SECURITY]` in the subject line.

Please include steps to reproduce, affected files or URL parameters, and potential impact. You can expect an acknowledgment within 72 hours.
