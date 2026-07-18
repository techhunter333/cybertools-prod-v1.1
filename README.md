# cybertools-prod v1.1

Flask security toolkit (CyberSuite) — production-oriented clone.

## Docs

| Doc | Purpose |
|-----|---------|
| [SECURITY.md](SECURITY.md) | Security review findings + checklist |
| [DEPLOY_PYTHONANYWHERE.md](DEPLOY_PYTHONANYWHERE.md) | GitHub → PythonAnywhere + **MySQL** step-by-step |
| [.env.example](.env.example) | Env var template (no secrets) |

## Local run (SQLite)

```powershell
cd D:\cybertools-prod-v1.1
python -m pip install -r requirements.txt
# use .env.local with USE_SQLITE_LOCAL=1 for local preview
python run.py
```

Open http://127.0.0.1:7000

## Production (PythonAnywhere + MySQL)

1. Push this repo **without** `.env` (see `.gitignore`).
2. On the server: create MySQL DB, virtualenv, server-only `.env` with `DATABASE_URL`.
3. Wire WSGI (`wsgi.py` / Web tab).
4. Full steps: [DEPLOY_PYTHONANYWHERE.md](DEPLOY_PYTHONANYWHERE.md).

## Never commit

- `.env`, `.env.local`
- `instance/` databases and uploads
- SQL dumps with real user data

## Version

See `VERSION` → **1.1**
