"""
WSGI entry for PythonAnywhere (and other WSGI hosts).

In the PA Web tab → WSGI configuration file, either:
  - point Source code at this project root and use this file, or
  - paste the load_dotenv + create_app block into the default WSGI file.

Do not put secrets in this file — use a .env next to the project (not in git).
"""
import os
import sys

# Project root (folder that contains run.py / app/)
project_home = os.path.dirname(os.path.abspath(__file__))
if project_home not in sys.path:
    sys.path.insert(0, project_home)

# Load secrets from .env on the server (gitignored)
try:
    from dotenv import load_dotenv

    load_dotenv(os.path.join(project_home, ".env"))
except Exception:
    pass

# Production safety: never force SQLite / insecure OAuth via leftover local flags
os.environ.pop("USE_SQLITE_LOCAL", None)
if os.environ.get("OAUTHLIB_INSECURE_TRANSPORT") == "1":
    # Prefer HTTPS only on the public host
    del os.environ["OAUTHLIB_INSECURE_TRANSPORT"]

from app import create_app  # noqa: E402

application = create_app()
