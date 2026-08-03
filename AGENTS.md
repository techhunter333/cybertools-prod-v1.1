# Project rules for CyberSuite (cybertools-prod-v1.1)

## Secrets / `.env` — never push

- **Never commit, stage, or push** real secret files: `.env`, `.env.local`, or any file with production keys/passwords.
- Real secrets live **only** on the deployment host (**PythonAnywhere**) and on the developer’s local machine (gitignored).
- The repo may contain **`.env.example` only** — placeholders, no real values.
- Before any `git add` / commit / push: confirm `.env` is not staged (`git status`). If it appears, unstage and leave it ignored.
- Do not put `SECRET_KEY`, `DATABASE_URL` passwords, OAuth client secrets, mail passwords, or API keys into source, docs, or commit messages.

## Safe workflow

1. Develop and test **locally** first when possible.
2. Push **code only** (app, static, templates, requirements, example env).
3. On PythonAnywhere: `git pull` + Web Reload; edit **server-side** `.env` only when secrets change (not via git).
