# Security review — cybertools-prod v1.1

Review date: 2026-07-18 (local audit of this tree).  
**Follow-up audit:** 2026-07-24 (auth, file share, headers, tool UI chrome).

## Severity summary

| Level | Count | Status |
|-------|------:|--------|
| Critical (secrets in tree) | 1 class | Must not go to GitHub |
| High | 2 fixed earlier + more in follow-up | SSRF; weak reset password; Google disabled bypass |
| Medium | several | See below |
| Low / good practices | — | Already present |

---

## CRITICAL — do not publish these files

These paths contain **real secrets and/or user data**. They are now in `.gitignore`.

| Path | Risk |
|------|------|
| `.env` | SECRET_KEY, MySQL password, OAuth secret, mail app password, API keys |
| `.env.local` | Local overrides |
| `instance/*.db` | Local databases |
| `instance/encrypted_uploads/*` | User file blobs |
| `*.sql` dumps | Schema + possible live emails / hashes |

### Required secret rotation

If this `.env` was ever shared, committed, or uploaded anywhere, **rotate immediately**:

1. Flask `SECRET_KEY` (invalidates all sessions)
2. MySQL password (PythonAnywhere Databases tab)
3. Google OAuth client secret
4. Gmail / SMTP app password
5. VirusTotal / AbuseIPDB keys

Generate a new secret key:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

---

## What looks good already

- Passwords hashed with `pbkdf2:sha256` (Werkzeug)
- Strong password policy on register (length + complexity)
- Rate limits on register / login (`flask-limiter`)
- Auth + `@admin_required` on admin panel
- `SESSION_COOKIE_HTTPONLY`, `SameSite=Lax`, secure cookies when not local
- `ProxyFix` for HTTPS behind PythonAnywhere
- Security headers: `X-Frame-Options`, `X-Content-Type-Options`, `X-XSS-Protection`
- Midnight IST session enforcement
- Redirect tracer had basic SSRF IP checks
- Client-side crypto tools keep secrets off-server by design
- Config loaded from environment (not hardcoded in code)

---

## Issues found (and what we did)

### 1. HIGH — SSRF on SQLi scanner (fixed)

`app/tools/sqli_scanner/routes.py` issued server-side GETs to user-supplied URLs with **no private-IP block**. A logged-in user could probe localhost / cloud metadata / internal networks.

**Fix applied:** block private/loopback/link-local hosts; only `http`/`https`; no redirects followed.

### 2. HIGH — Redirect chain SSRF (fixed)

Redirect tracer checked the **first** URL only. A public host that 302s to `http://127.0.0.1` could still be followed.

**Fix applied:** re-check each hop target before following.

### 3. MEDIUM — No CSRF tokens on form POSTs

Most state-changing forms are classic POST without Flask-WTF CSRF. Mitigations: `SameSite=Lax` cookies, login required on tools. For higher assurance, add Flask-WTF CSRF later.

### 4. MEDIUM — In-memory rate limiter

`flask-limiter` defaults to memory storage. On multi-worker / multi-process hosts limits are weaker. For PA free tier (usually one worker) this is acceptable; for scale use Redis.

### 5. MEDIUM — Network tools can still hit the public internet

SQLi tester, threat lookup, WHOIS, redirect tracer make outbound requests. That is intentional for the product, but:

- Only allow authorized targets (your ToS already says this)
- Rate-limit those endpoints in production if abuse appears
- SQLi tool remains login-gated

### 6. MEDIUM — File share download without login when no email/password

`file_share` download endpoints allow anonymous access if the share has no password and no allowed email. Design choice for share links — ensure users set a password for sensitive files.

### 7. LOW — Fallback `SECRET_KEY`

`SECRET_KEY=os.getenv("SECRET_KEY") or "dev-only-change-me-local"` — fine for local only. **Must set a real key on PythonAnywhere.**

### 8. LOW — Debug mode

`DEBUG=is_local` when `USE_SQLITE_LOCAL` or `FLASK_ENV=development`. On PA: **do not set** `USE_SQLITE_LOCAL` or `FLASK_ENV=development`.

### 9. LOW — OAuth insecure transport

Local `.env` may contain `OAUTHLIB_INSECURE_TRANSPORT=1`. **Never enable on production.** `wsgi.py` strips it if present.

### 10. LOW — HSTS

Previously commented out. **Enabled** when not local and secure cookies are on.

---

## Follow-up fixes (2026-07-24)

| Issue | Fix |
|-------|-----|
| Password reset accepted weak passwords | Same `validate_password_strength` as register |
| Google OAuth skipped `is_disabled` | Block disabled accounts after OAuth |
| Google usernames with spaces | Sanitize to `[a-zA-Z0-9_]` 3–20 |
| Open redirect via `next=` | Only relative paths; login uses `safe_next_url` |
| File share password via GET | Download API **POST only** |
| File share path / ID abuse | UUID validation + path confinement |
| Email error leaks | Generic flash; log server-side |
| Forgot / resend unthrottled | Rate limits 5/min |
| Prod default SECRET_KEY | Refuse start without real key |
| Security headers | Referrer-Policy, Permissions-Policy, COOP, CSP |
| Maintenance blocked all auth | Auth routes + admin panel for admins |
| Help/Clear/Copy/Pop out on FAQ/profile | Only on catalog tool pages (`isInteractiveToolPage`) |

### CSRF protection (added 2026-07-24)

- **Flask-WTF** `CSRFProtect` enabled app-wide for auth, admin, contact, newsletter, favorites.
- Hidden `csrf_token` on forms + meta tag + auto-inject script for POST forms.
- Favorites AJAX sends `X-CSRFToken` header.
- **Tool blueprints exempt** (JSON/client-side tools) so crypto/upload APIs keep working.
- Google OAuth blueprint exempt.

### Still recommended (not fully productized)

- Redis-backed rate limiter for multi-worker hosts
- Full CSP without `'unsafe-inline'` (requires script/style nonces)
- Optional CSRF on remaining tool JSON APIs if you want defense-in-depth beyond SameSite

---

## Pre-GitHub checklist

- [x] `.gitignore` excludes `.env`, instance data, SQL dumps
- [x] `.env.example` with placeholders only
- [ ] Confirm `git status` shows **no** `.env` / `instance/` / `*.sql`
- [ ] Create private or public repo as you prefer (private recommended if still experimental)
- [ ] Rotate secrets if they were ever exposed

## Pre-PythonAnywhere checklist

- [ ] Fresh `.env` on the server only (not from git)
- [ ] MySQL DB created; `DATABASE_URL` URL-encoded password
- [ ] `USE_SQLITE_LOCAL` **unset**
- [ ] `SESSION_COOKIE_SECURE=True`
- [ ] `FLASK_ENV=production` (or unset development)
- [ ] Install `requirements.txt` in the virtualenv
- [ ] WSGI points at `wsgi.py` / `application`
- [ ] Reload web app after every `.env` change
