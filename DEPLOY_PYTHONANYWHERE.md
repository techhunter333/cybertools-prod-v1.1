# Deploy cybertools-prod v1.1 on PythonAnywhere (MySQL)

Step-by-step guide from a clean GitHub repo to a live HTTPS site.

---

## What you need before starting

| Item | Notes |
|------|--------|
| PythonAnywhere account | Free or paid; free has outbound limits (some tools call external APIs) |
| GitHub repo | Code **without** `.env` (this project’s `.gitignore` handles that) |
| MySQL on PA | Databases tab → Create database |
| Optional | Gmail app password, Google OAuth client, VirusTotal key |

PythonAnywhere MySQL host pattern:

```text
USERNAME.mysql.pythonanywhere-services.com
```

Full database name:

```text
USERNAME$your_db_name
```

Example: user `johndoe`, db `cybersuite_v2` → `johndoe$cybersuite_v2`.

---

## Step 0 — Local: confirm nothing secret is committed

On your PC (PowerShell):

```powershell
cd D:\cybertools-prod-v1.1
git status
```

Must **not** list:

- `.env`
- `.env.local`
- `instance/`
- `*.sql` dumps
- `encrypted_uploads`

Safe to commit: code, `requirements.txt`, `.env.example`, `wsgi.py`, docs.

---

## Step 1 — Create GitHub repo and push

```powershell
cd D:\cybertools-prod-v1.1
git init
git add .
git status
# double-check .env is NOT staged
git commit -m "Initial cybertools-prod v1.1 (no secrets)"
git branch -M main
git remote add origin https://github.com/YOUR_USER/cybertools-prod-v1.1.git
git push -u origin main
```

Use a **private** repo if you want until you are happy with security.

---

## Step 2 — PythonAnywhere: clone the repo

1. Log in → **Consoles** → **Bash**.
2. Clone (adjust path/user):

```bash
cd ~
git clone https://github.com/YOUR_USER/cybertools-prod-v1.1.git
cd cybertools-prod-v1.1
```

Or for a private repo, use a GitHub personal access token when prompted.

---

## Step 3 — Create MySQL database

1. Dashboard → **Databases**.
2. Set/confirm MySQL password (save it somewhere safe).
3. **Create a database**, e.g. `cybersuite_v2`  
   → actual name becomes `YOURUSERNAME$cybersuite_v2`.
4. Optional: open **phpMyAdmin** and leave tables empty for now (Flask can create tables — see Step 6).

---

## Step 4 — Virtualenv + packages

In a Bash console:

```bash
cd ~/cybertools-prod-v1.1

# Use a Python version PA supports (3.10 / 3.11 common)
python3.10 -m venv ~/.virtualenvs/cybertools-v11
source ~/.virtualenvs/cybertools-v11/bin/activate

pip install --upgrade pip
pip install -r requirements.txt
```

If `mysql-connector-python` fails, try:

```bash
pip install mysql-connector-python
```

---

## Step 5 — Create `.env` **on the server only**

```bash
cd ~/cybertools-prod-v1.1
nano .env
```

Paste a production config (fill in real values):

```ini
SECRET_KEY=PASTE_LONG_RANDOM_HEX_HERE
DATABASE_URL=mysql+mysqlconnector://YOURUSERNAME:URL_ENCODED_PASSWORD@YOURUSERNAME.mysql.pythonanywhere-services.com/YOURUSERNAME$cybersuite_v2

SESSION_COOKIE_SECURE=True
FLASK_ENV=production
MAINTENANCE_MODE=False

VIRUSTOTAL_API_KEY=
ABUSEIPDB_API_KEY=

GOOGLE_OAUTH_CLIENT_ID=
GOOGLE_OAUTH_CLIENT_SECRET=

MAIL_SERVER=smtp.gmail.com
MAIL_PORT=587
MAIL_USE_TLS=True
MAIL_USERNAME=you@gmail.com
MAIL_PASSWORD=your_gmail_app_password
```

### Password URL-encoding (important)

If the MySQL password contains special characters, encode them in `DATABASE_URL`:

| Char | Encode |
|------|--------|
| `@` | `%40` |
| `*` | `%2A` |
| `#` | `%23` |
| `%` | `%25` |
| `:` | `%3A` |
| `/` | `%2F` |
| ` ` (space) | `%20` |

Example: password `Fr@D2*` → `Fr%40D2%2A`.

### Do **not** set on production

```ini
USE_SQLITE_LOCAL=1
FLASK_ENV=development
OAUTHLIB_INSECURE_TRANSPORT=1
SESSION_COOKIE_SECURE=False
```

Those force SQLite / weak cookies / HTTP OAuth and break or weaken production.

Save: `Ctrl+O`, Enter, `Ctrl+X`.

Verify secrets file is not tracked:

```bash
# should print nothing sensitive; .env must exist only on disk
ls -la .env
```

---

## Step 6 — Create tables in MySQL

With venv active:

```bash
cd ~/cybertools-prod-v1.1
source ~/.virtualenvs/cybertools-v11/bin/activate
python - <<'PY'
from app import create_app
from app.extensions import db
app = create_app()
with app.app_context():
    db.create_all()
    print("Tables created OK")
PY
```

If this errors with “Access denied” or “Unknown database”, fix `DATABASE_URL` first.

### Promote yourself to admin (optional)

```bash
python - <<'PY'
from app import create_app
from app.extensions import db
from app.models import User
app = create_app()
with app.app_context():
    u = User.query.filter_by(email="YOU@example.com").first()
    if not u:
        print("Register via the website first, then re-run this.")
    else:
        u.is_admin = True
        u.is_verified = True
        db.session.commit()
        print("Admin OK:", u.username)
PY
```

---

## Step 7 — Web app + WSGI

1. **Web** tab → **Add a new web app**.
2. Manual configuration → **Python 3.10** (match venv).
3. **Source code**: `/home/YOURUSERNAME/cybertools-prod-v1.1`
4. **Working directory**: `/home/YOURUSERNAME/cybertools-prod-v1.1`
5. **Virtualenv**: `/home/YOURUSERNAME/.virtualenvs/cybertools-v11`
6. Open **WSGI configuration file** and replace contents with something like:

```python
import os
import sys

project_home = "/home/YOURUSERNAME/cybertools-prod-v1.1"
if project_home not in sys.path:
    sys.path.insert(0, project_home)

from dotenv import load_dotenv
load_dotenv(os.path.join(project_home, ".env"))

# Production safety
os.environ.pop("USE_SQLITE_LOCAL", None)
os.environ.pop("OAUTHLIB_INSECURE_TRANSPORT", None)

from app import create_app
application = create_app()
```

Or point to the repo’s `wsgi.py` if your PA setup allows importing it:

```python
import sys
project_home = "/home/YOURUSERNAME/cybertools-prod-v1.1"
sys.path.insert(0, project_home)
from wsgi import application  # noqa: F401
```

7. Click **Reload** on the Web tab.

Visit: `https://YOURUSERNAME.pythonanywhere.com`

---

## Step 8 — Static files (if CSS/JS 404)

Web tab → **Static files**:

| URL | Directory |
|-----|-----------|
| `/static/` | `/home/YOURUSERNAME/cybertools-prod-v1.1/app/static/` |

Reload the web app.

---

## Step 9 — What to change vs local SQLite

| Setting | Local (dev) | PythonAnywhere prod |
|---------|-------------|---------------------|
| Database | SQLite via `USE_SQLITE_LOCAL=1` | MySQL `DATABASE_URL` |
| `.env.local` | OK for overrides | **Do not create** |
| `SESSION_COOKIE_SECURE` | False | **True** |
| `FLASK_ENV` | development | production / unset |
| Debug | on (local) | **off** |
| `OAUTHLIB_INSECURE_TRANSPORT` | sometimes 1 | **unset** |
| Server | `python run.py` :7000 | WSGI + HTTPS |
| Uploads path | `instance/encrypted_uploads` | same under project `instance/` — ensure writable |

### Writable folders on PA

```bash
mkdir -p ~/cybertools-prod-v1.1/instance/encrypted_uploads
chmod 755 ~/cybertools-prod-v1.1/instance
```

---

## Step 10 — Google OAuth (optional)

Google Cloud Console → OAuth client → Authorized redirect URIs:

```text
https://YOURUSERNAME.pythonanywhere.com/auth/login/google/authorized
```

Also add authorized JavaScript origin:

```text
https://YOURUSERNAME.pythonanywhere.com
```

---

## Step 11 — Email (optional but needed for register verify)

- Gmail: enable 2FA → create **App password** → put in `MAIL_PASSWORD`.
- Free PA may block some SMTP ports; if mail fails, check PA forums / paid plans / alternative SMTP.

---

## Step 12 — Smoke test after deploy

1. Open site over **HTTPS**
2. Register / login
3. Open Dashboard tools
4. Admin `/admin` if you promoted yourself
5. Health: `/health` should return JSON with `"status":"ok"`
6. Confirm no Werkzeug debugger or stack traces to users

---

## Updating the app later

```bash
cd ~/cybertools-prod-v1.1
source ~/.virtualenvs/cybertools-v11/bin/activate
git pull
pip install -r requirements.txt
# Web tab → Reload
```

Never commit `.env`. After pulling, your server `.env` stays as-is.

---

## Common errors

| Error | Fix |
|-------|-----|
| `Access denied for user` | Wrong MySQL password or not URL-encoded |
| `Unknown database` | Use full name `user$db` |
| Site works but tools “DB error” | `USE_SQLITE_LOCAL` still set — remove it |
| Cookies / login loop | `SESSION_COOKIE_SECURE=True` + visit HTTPS only |
| Import errors in error log | Wrong virtualenv path or missing `pip install` |
| CSS missing | Static files mapping |
| Outbound API fails (VirusTotal, etc.) | Free PA whitelist; paid plan for unrestricted internet |

Error logs: **Web** tab → **Error log** (most useful for 500s).

---

## Minimal “what we change for MySQL” recap

Your app already supports MySQL when:

1. `DATABASE_URL` starts with `mysql+mysqlconnector://...`
2. `USE_SQLITE_LOCAL` is **not** set
3. `mysql-connector-python` is installed (in `requirements.txt`)
4. Pool options kick in automatically (`pool_pre_ping`, `pool_recycle`) in `app/__init__.py`

You do **not** need to rewrite models for MySQL — SQLAlchemy handles it. Just create tables once with `db.create_all()` or import a clean schema (not a dump full of other people’s data).
