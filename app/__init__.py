from flask import Flask, render_template, url_for, request
from dotenv import load_dotenv
import os
from .extensions import db, login_manager, limiter, mail, socketio, csrf
from .models import User
from flask_dance.contrib.google import make_google_blueprint, google
from datetime import timedelta
from werkzeug.middleware.proxy_fix import ProxyFix # [CRITICAL FOR PROD]

def create_app():
    app = Flask(__name__)

    # --- PRODUCTION SECURITY ---
    # [IMPORTANT] Remove insecure transport override for production
    # os.environ['OAUTHLIB_INSECURE_TRANSPORT'] = '1'
    os.environ['OAUTHLIB_RELAX_TOKEN_SCOPE'] = '1'

    # Load .env
    basedir = os.path.abspath(os.path.dirname(__file__))
    root_dir = os.path.dirname(basedir)
    dotenv_path = os.path.join(root_dir, '.env')

    if os.path.exists(dotenv_path):
        load_dotenv(dotenv_path)
    # Local overrides (not for production): .env.local
    local_env = os.path.join(root_dir, ".env.local")
    if os.path.exists(local_env):
        load_dotenv(local_env, override=True)

    # Local UI preview: SQLite + HTTP cookies (set USE_SQLITE_LOCAL=1 in .env.local)
    use_sqlite_local = os.getenv("USE_SQLITE_LOCAL", "").strip() in ("1", "true", "True", "yes")
    database_url = os.getenv("DATABASE_URL") or ""
    if use_sqlite_local:
        instance_dir = os.path.join(root_dir, "instance")
        os.makedirs(instance_dir, exist_ok=True)
        sqlite_path = os.path.join(instance_dir, "cybersuite_local.db").replace("\\", "/")
        database_url = f"sqlite:///{sqlite_path}"

    is_local = use_sqlite_local or os.getenv("FLASK_ENV") == "development"
    cookie_secure = (
        False
        if is_local
        else (os.getenv("SESSION_COOKIE_SECURE", "True") in ("1", "true", "True", "yes"))
    )

    # --- CONFIGURATION ---
    secret_key = (os.getenv("SECRET_KEY") or "").strip()
    if not secret_key:
        if is_local:
            secret_key = "dev-only-change-me-local"
        else:
            raise RuntimeError(
                "SECRET_KEY must be set in production (.env). "
                "Generate with: python -c \"import secrets; print(secrets.token_hex(32))\""
            )
    if not is_local and secret_key == "dev-only-change-me-local":
        raise RuntimeError("Refusing to run production with the default SECRET_KEY.")

    if not database_url and not is_local:
        raise RuntimeError("DATABASE_URL must be set in production.")

    app.config.from_mapping(
        SECRET_KEY=secret_key,
        SQLALCHEMY_DATABASE_URI=database_url,
        SQLALCHEMY_TRACK_MODIFICATIONS=False,

        SESSION_PERMANENT=True,
        PERMANENT_SESSION_LIFETIME=86400,

        # MySQL pool options only apply to MySQL URLs
        SQLALCHEMY_ENGINE_OPTIONS=(
            {
                "pool_recycle": 280,
                "pool_pre_ping": True,
            }
            if database_url.startswith("mysql")
            else {}
        ),

        # API Keys
        VIRUSTOTAL_API_KEY=os.getenv("VIRUSTOTAL_API_KEY"),
        ABUSEIPDB_API_KEY=os.getenv("ABUSEIPDB_API_KEY"),

        # Email Configuration
        MAIL_SERVER=os.getenv("MAIL_SERVER"),
        MAIL_PORT=int(os.getenv("MAIL_PORT") or 587),
        MAIL_USE_TLS=os.getenv("MAIL_USE_TLS") == "True",
        MAIL_USERNAME=os.getenv("MAIL_USERNAME"),
        MAIL_PASSWORD=os.getenv("MAIL_PASSWORD"),
        MAIL_DEFAULT_SENDER=os.getenv("MAIL_USERNAME"),

        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=cookie_secure,
        MAX_CONTENT_LENGTH=100 * 1024 * 1024,
        DEBUG=is_local,

        # CSRF (Flask-WTF) — protects auth/admin/main form POSTs
        WTF_CSRF_ENABLED=True,
        WTF_CSRF_TIME_LIMIT=None,  # session-bound; avoid mid-form expiry on long admin pages
        WTF_CSRF_HEADERS=["X-CSRFToken", "X-CSRF-Token"],
        WTF_CSRF_SSL_STRICT=not is_local,

        # Browser cache for /static (1 week). Bump filenames or SW version when shipping asset changes.
        SEND_FILE_MAX_AGE_DEFAULT=604800,
    )

    # [CRITICAL] Fix for HTTPS on PythonAnywhere/Nginx
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)

    # Inject Security Headers & Visitor Tracking Cookie
    @app.after_request
    def add_security_headers(response):
        # 1. Security Headers
        response.headers['X-Frame-Options'] = 'SAMEORIGIN'
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-XSS-Protection'] = '1; mode=block'
        response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        response.headers['Permissions-Policy'] = (
            'geolocation=(), microphone=(), camera=(), payment=()'
        )
        response.headers['Cross-Origin-Opener-Policy'] = 'same-origin'
        # Conservative CSP — self + CDNs used by app (Font Awesome, Chart.js, Google Fonts)
        if not response.headers.get('Content-Security-Policy'):
            response.headers['Content-Security-Policy'] = (
                "default-src 'self'; "
                "script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com "
                "https://cdn.jsdelivr.net https://fonts.googleapis.com; "
                "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com "
                "https://cdn.jsdelivr.net https://fonts.googleapis.com; "
                "font-src 'self' https://cdnjs.cloudflare.com https://fonts.gstatic.com data:; "
                "img-src 'self' data: blob: https:; "
                "connect-src 'self' https:; "
                "frame-ancestors 'self'; "
                "base-uri 'self'; "
                "form-action 'self' https://accounts.google.com"
            )
        # HSTS on real HTTPS hosts (skip local/dev)
        if not is_local and cookie_secure:
            response.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'


        return response


    @app.after_request
    def set_session_expiry(response):
        # Calculate seconds until Midnight IST
        from datetime import datetime, timedelta
        from flask_login import current_user
        now_ist = datetime.utcnow() + timedelta(hours=5, minutes=30)
        midnight_ist = (now_ist + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
        seconds_until_midnight = int((midnight_ist - now_ist).total_seconds())

        # If the user is logged in, update the session cookie expiration
        if current_user.is_authenticated:
            # We can't easily modify the 'session' cookie directly here without complex logic,
            # BUT since we have the 'enforce_midnight_logout' middleware,
            # we don't strictly need the cookie to die at midnight.
            # We just need it to survive the browser close.
            pass

        return response





    # --- INITIALIZE EXTENSIONS ---
    db.init_app(app)
    login_manager.init_app(app)
    login_manager.login_view = 'auth.login'
    login_manager.login_message = "Please log in to access this page."
    login_manager.login_message_category = "error"
    mail.init_app(app)
    limiter.init_app(app)
    csrf.init_app(app)
    # socketio.init_app(app) # Uncomment if using WebSockets (Secure Messenger)

    from flask_wtf.csrf import CSRFError

    @app.errorhandler(CSRFError)
    def handle_csrf_error(e):
        """Friendly message when CSRF validation fails."""
        from flask import flash, redirect, request, url_for, jsonify
        wants_json = (
            request.headers.get("X-Requested-With") == "XMLHttpRequest"
            or request.is_json
            or (request.content_type or "").startswith("application/json")
            or "/api/" in (request.path or "")
        )
        if wants_json:
            return jsonify({"error": "Invalid or missing CSRF token. Refresh and try again."}), 400
        flash("Security check failed (CSRF). Please refresh the page and try again.", "error")
        ref = request.referrer or ""
        # Same-host relative prefer; else path-only if absolute same site is hard — use endpoint
        ep = request.endpoint or ""
        if ep.startswith("auth."):
            return redirect(url_for("auth.login"))
        if ep.startswith("admin."):
            return redirect(url_for("admin.dashboard"))
        return redirect(url_for("main.dashboard"))

    @login_manager.user_loader
    def load_user(user_id):
        # Request-local memoization (Flask-Login may call loader more than once)
        from flask import g
        key = "_cs_user_%s" % user_id
        if key in g:
            return getattr(g, key)
        try:
            user = db.session.get(User, int(user_id))
        except Exception:
            user = User.query.get(int(user_id))
        setattr(g, key, user)
        return user

    @login_manager.unauthorized_handler
    def unauthorized():
        """Return JSON for AJAX/API calls so clients never parse an HTML login page as JSON."""
        from flask import request, jsonify, redirect, url_for

        path = request.path or ""
        # API-style endpoints that must never return an HTML login page
        api_suffixes = (
            "/shorten",
            "/query",
            "/scan",
            "/trace",
            "/crack",
            "/lookup",
            "/get-feed",
            "/api/create",
            "/api/list",
            "/api/add",
            "/api/update",
            "/api/upload",
        )
        wants_json = (
            request.headers.get("X-Requested-With") == "XMLHttpRequest"
            or (request.accept_mimetypes.best and "application/json" in str(request.accept_mimetypes.best))
            or request.is_json
            or (request.content_type or "").startswith("application/json")
            or "/api/" in path
            or any(path.endswith(s) for s in api_suffixes)
        )
        if wants_json:
            return jsonify({"error": "Please log in to continue.", "login_required": True}), 401
        # Relative path only — prevents open redirects via full external URLs
        next_path = request.full_path if request.query_string else request.path
        if next_path.endswith("?"):
            next_path = next_path[:-1]
        if not next_path.startswith("/") or next_path.startswith("//"):
            next_path = None
        return redirect(url_for("auth.login", next=next_path) if next_path else url_for("auth.login"))

    # --- REGISTER BLUEPRINTS ---
    from .routes.auth import bp as auth_bp
    from .routes.admin import bp as admin_bp
    from .routes.main import bp as main_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(main_bp)

    # Ensure admin-related columns/tables exist on older SQLite DBs
    try:
        with app.app_context():
            from .routes.admin import ensure_admin_schema
            ensure_admin_schema()
    except Exception as _schema_err:
        app.logger.warning("admin schema ensure on boot: %s", _schema_err)

    # Tools
    from .tools.cipher_tool import bp as cipher_tool_bp
    from .tools.cryptoguard import bp as cryptoguard_bp
    from .tools.password_strength import bp as password_strength_bp
    from .tools.password_generator import bp as password_generator_bp
    from .tools.encoder_decoder import bp as encoder_decoder_bp
    from .tools.steganography import bp as steganography_bp
    from .tools.pastebin import bp as pastebin_bp
    from .tools.redirect_checker import bp as redirect_checker_bp
    from .tools.threat_lookup import bp as threat_lookup_bp
    from .tools.threat_news import bp as threat_news_bp
    from .tools.file_encryptor import bp as file_encryptor_bp
    from .tools.digital_signature import bp as digital_signature_bp
    from .tools.hashing_utility import bp as hashing_utility_bp
    from .tools.hash_cracker import bp as hash_cracker_bp
    from .tools.qr_generator import bp as qr_generator_bp
    from .tools.url_shortener import bp as url_shortener_bp
    from .tools.file_share import bp as file_share_bp
    from .tools.subnet_calc import bp as subnet_calc_bp
    from .tools.metadata_tool import bp as metadata_tool_bp
    from .tools.whois_lookup import bp as whois_lookup_bp
    from .tools.sqli_scanner import bp as sqli_scanner_bp
    from .tools.jwt_debugger import bp as jwt_debugger_bp
    from .tools.image_redactor import bp as redactor_bp
    from .tools.watermark_tool import bp as watermark_bp
    from .tools.password_manager import bp as pw_manager_bp
    from .tools.totp_generator import bp as totp_generator_bp
    from .tools.regex_tester import bp as regex_tester_bp
    from .tools.text_diff import bp as text_diff_bp
    from .tools.cert_decoder import bp as cert_decoder_bp
    from .tools.uuid_generator import bp as uuid_generator_bp
    from .tools.secret_note import bp as secret_note_bp
    from .tools.base64_file import bp as base64_file_bp
    from .tools.cron_explainer import bp as cron_explainer_bp
    from .tools.json_formatter import bp as json_formatter_bp
    from .tools.pwned_check import bp as pwned_check_bp
    from .tools.ssh_fingerprint import bp as ssh_fingerprint_bp
    from .tools.contrast_checker import bp as contrast_checker_bp

    app.register_blueprint(cipher_tool_bp)
    app.register_blueprint(cryptoguard_bp)
    app.register_blueprint(password_strength_bp)
    app.register_blueprint(password_generator_bp)
    app.register_blueprint(encoder_decoder_bp)
    app.register_blueprint(steganography_bp)
    app.register_blueprint(pastebin_bp)
    app.register_blueprint(redirect_checker_bp)
    app.register_blueprint(threat_lookup_bp)
    app.register_blueprint(threat_news_bp)
    app.register_blueprint(file_encryptor_bp)
    app.register_blueprint(digital_signature_bp)
    app.register_blueprint(hashing_utility_bp)
    app.register_blueprint(hash_cracker_bp)
    app.register_blueprint(qr_generator_bp)
    app.register_blueprint(url_shortener_bp)
    app.register_blueprint(file_share_bp)
    app.register_blueprint(subnet_calc_bp)
    app.register_blueprint(metadata_tool_bp)
    app.register_blueprint(whois_lookup_bp)
    app.register_blueprint(sqli_scanner_bp)
    app.register_blueprint(jwt_debugger_bp)
    app.register_blueprint(redactor_bp)
    app.register_blueprint(watermark_bp)
    app.register_blueprint(pw_manager_bp)
    app.register_blueprint(totp_generator_bp)
    app.register_blueprint(regex_tester_bp)
    app.register_blueprint(text_diff_bp)
    app.register_blueprint(cert_decoder_bp)
    app.register_blueprint(uuid_generator_bp)
    app.register_blueprint(secret_note_bp)
    app.register_blueprint(base64_file_bp)
    app.register_blueprint(cron_explainer_bp)
    app.register_blueprint(json_formatter_bp)
    app.register_blueprint(pwned_check_bp)
    app.register_blueprint(ssh_fingerprint_bp)
    app.register_blueprint(contrast_checker_bp)

    # Google OAuth
    google_bp = make_google_blueprint(
        client_id=os.getenv("GOOGLE_OAUTH_CLIENT_ID"),
        client_secret=os.getenv("GOOGLE_OAUTH_CLIENT_SECRET"),
        scope=[
            "https://www.googleapis.com/auth/userinfo.email",
            "https://www.googleapis.com/auth/userinfo.profile",
            "openid"
        ],
        redirect_url="/auth/google/authorized"
    )
    app.register_blueprint(google_bp, url_prefix="/auth/login")

    # CSRF: protect auth + admin + main form POSTs.
    # Tool blueprints use JSON/fetch APIs and client-side crypto — exempt them.
    # Google OAuth redirects must also be exempt.
    _tool_blueprints = (
        cipher_tool_bp, cryptoguard_bp, password_strength_bp, password_generator_bp,
        encoder_decoder_bp, steganography_bp, pastebin_bp, redirect_checker_bp,
        threat_lookup_bp, threat_news_bp, file_encryptor_bp, digital_signature_bp,
        hashing_utility_bp, hash_cracker_bp, qr_generator_bp, url_shortener_bp,
        file_share_bp, subnet_calc_bp, metadata_tool_bp, whois_lookup_bp,
        sqli_scanner_bp, jwt_debugger_bp, redactor_bp, watermark_bp, pw_manager_bp,
        totp_generator_bp, regex_tester_bp, text_diff_bp, cert_decoder_bp,
        uuid_generator_bp, secret_note_bp, base64_file_bp, cron_explainer_bp,
        json_formatter_bp, pwned_check_bp, ssh_fingerprint_bp, contrast_checker_bp,
        google_bp,
    )
    for _bp in _tool_blueprints:
        csrf.exempt(_bp)

    # --- FILTERS & PROCESSORS ---
    def _parse_dt(value):
        """Normalize DB/string timestamps to timezone-aware UTC datetime."""
        from datetime import datetime, timezone
        if value is None or value == "":
            return None
        if isinstance(value, datetime):
            dt = value
        else:
            s = str(value).strip()
            if not s or s.lower() in ("none", "null"):
                return None
            # Normalize common SQL / ISO variants
            s = s.replace("Z", "+00:00")
            if " " in s and "T" not in s:
                s = s.replace(" ", "T", 1)
            try:
                dt = datetime.fromisoformat(s)
            except ValueError:
                for fmt in (
                    "%Y-%m-%d %H:%M:%S.%f",
                    "%Y-%m-%d %H:%M:%S",
                    "%Y-%m-%dT%H:%M:%S.%f",
                    "%Y-%m-%dT%H:%M:%S",
                    "%Y-%m-%d",
                ):
                    try:
                        dt = datetime.strptime(str(value).strip(), fmt)
                        break
                    except ValueError:
                        dt = None
                if dt is None:
                    return None
        if dt.tzinfo is None:
            # Models store naive UTC (datetime.utcnow)
            dt = dt.replace(tzinfo=timezone.utc)
        return dt

    @app.template_filter("format_datetime")
    def format_datetime(value, format="full"):
        """
        Exact admin-friendly timestamps.
        Stored as UTC; displayed in IST (UTC+5:30) with seconds.
        format: full | medium | short | iso | utc
        """
        from datetime import timedelta, timezone
        dt = _parse_dt(value)
        if not dt:
            return "—"
        try:
            ist = timezone(timedelta(hours=5, minutes=30))
            local = dt.astimezone(ist)
            if format == "iso":
                return local.strftime("%Y-%m-%d %H:%M:%S") + " IST"
            if format == "utc":
                utc = dt.astimezone(timezone.utc)
                return utc.strftime("%Y-%m-%d %H:%M:%S") + " UTC"
            if format == "short":
                return local.strftime("%d %b %Y")
            if format == "medium":
                # Minutes only (legacy compact)
                return local.strftime("%d %b %Y, %I:%M %p") + " IST"
            # full — exact time with seconds (default)
            return local.strftime("%d %b %Y, %I:%M:%S %p") + " IST"
        except Exception:
            return str(value)

    @app.template_filter("format_datetime_iso")
    def format_datetime_iso(value):
        """ISO-8601 UTC string for data-utc attributes / machine use."""
        from datetime import timezone
        dt = _parse_dt(value)
        if not dt:
            return ""
        return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    # Error Handlers
    @app.errorhandler(404)
    def page_not_found(e):
        return render_template('errors/404.html'), 404

    @app.errorhandler(500)
    def internal_server_error(e):
        return render_template('errors/500.html'), 500

    @app.errorhandler(403)
    def access_denied(e):
        return render_template('errors/403.html'), 403

    def _skip_heavy_context():
        ep = request.endpoint or ""
        if (not ep) or ("static" in ep) or ep.endswith(".static"):
            return True
        # JSON/API endpoints don't need sidebar favorites / footer stats
        path = request.path or ""
        if path.startswith("/api/") or path.startswith("/admin/api/"):
            return True
        if request.headers.get("X-Requested-With") == "XMLHttpRequest":
            return True
        return False

    def _asset_flags():
        """Which heavy front-end assets this page needs."""
        path = (request.path or "/").rstrip("/") or "/"
        is_auth = path.startswith("/auth")
        is_admin = path.startswith("/admin")
        is_doc = path in (
            "/faq", "/about", "/contact", "/privacy", "/terms", "/security",
            "/security-checklist", "/privacy-map", "/activity",
        ) or path.startswith("/auth")
        is_dashboard = path in ("/", "/dashboard")
        # Tool pages = logged-in app routes that are not dashboard/docs/admin
        load_tools_help = (
            not is_auth
            and not is_admin
            and not is_doc
            and not is_dashboard
            and path not in ("/health",)
        )
        return dict(
            load_admin_css=is_admin,
            load_tools_help=load_tools_help,
            load_stars_js=is_auth,
            is_dashboard=is_dashboard,
        )

    # ONE context processor for light flags + cached sidebar data (fewer hooks)
    @app.context_processor
    def inject_page_context():
        from flask_login import current_user
        from app.extensions import (
            cache_get_favorites,
            cache_set_favorites,
            cache_get_announcement,
            cache_set_announcement,
        )

        flags = _asset_flags()
        # Footer stats load async via /api/visitor-stats — never block HTML on COUNT DISTINCT
        out = dict(
            visitor_total=None,
            visitor_today=None,
            user_favorites=[],
            site_announcement=None,
            **flags,
        )
        if _skip_heavy_context():
            return out

        if current_user.is_authenticated:
            uid = current_user.id
            hit = cache_get_favorites(uid)
            if hit is not None:
                out["user_favorites"] = hit
            else:
                try:
                    from .models import Favorite
                    favs = Favorite.query.filter_by(user_id=uid).all()
                    cache_set_favorites(uid, favs)
                    out["user_favorites"] = favs
                except Exception:
                    out["user_favorites"] = []

            ok, ann = cache_get_announcement()
            if ok:
                out["site_announcement"] = ann
            else:
                try:
                    from .models import SiteAnnouncement
                    ann = (
                        SiteAnnouncement.query.filter_by(is_active=True)
                        .order_by(SiteAnnouncement.updated_at.desc())
                        .first()
                    )
                    cache_set_announcement(ann)
                    out["site_announcement"] = ann
                except Exception:
                    out["site_announcement"] = None

        return out

    @app.after_request
    def add_cache_headers(response):
        """Long-cache hashed static assets; keep HTML short-lived."""
        try:
            path = request.path or ""
            if path.startswith("/static/"):
                response.headers["Cache-Control"] = "public, max-age=604800, immutable"
            elif response.content_type and "text/html" in response.content_type:
                # Avoid stale HTML after deploys; still allow bfcache
                response.headers.setdefault(
                    "Cache-Control", "no-cache, private"
                )
        except Exception:
            pass
        return response






    # [TEST FIX] Simple Maintenance Check
    @app.before_request
    def check_maintenance():
        # Fast path: maintenance almost always off
        if os.environ.get("MAINTENANCE_MODE", "").strip() not in ("True", "true", "1", "yes"):
            return
        if request.endpoint and "static" in (request.endpoint or ""):
            return
        if request.endpoint and (
            request.endpoint.startswith("auth.")
            or "static" in (request.endpoint or "")
        ):
            return
        try:
            from flask_login import current_user
            if (
                current_user.is_authenticated
                and getattr(current_user, "is_admin", False)
                and request.endpoint
                and request.endpoint.startswith("admin.")
            ):
                return
        except Exception:
            pass
        return render_template("errors/maintenance.html"), 503

    # [THE ULTIMATE FIX] Enforce Midnight IST Logout
    @app.before_request
    def enforce_midnight_logout():
        from flask_login import current_user, logout_user
        from flask import session, flash, redirect, url_for, request, make_response
        from datetime import datetime, timedelta

        ep = request.endpoint or ""
        if "static" in ep:
            return
        # Only check if they are currently considered logged in
        if current_user.is_authenticated:

            # 1. What is the date right now in IST?
            now_ist = datetime.utcnow() + timedelta(hours=5, minutes=30)
            current_date_str = now_ist.strftime('%Y-%m-%d')

            # 2. When did they log in?
            login_date = session.get('login_date_ist')
            # Fast path: same calendar day — zero work
            if login_date == current_date_str:
                return

            # 3. If dates don't match (Midnight passed or old session)
            if login_date != current_date_str:

                # A. Force standard logout
                logout_user()

                # B. Wipe the server-side session dictionary
                session.clear()

                # API / AJAX: return JSON (never HTML login page as "JSON")
                wants_json = (
                    request.headers.get("X-Requested-With") == "XMLHttpRequest"
                    or request.is_json
                    or (request.accept_mimetypes.best and "json" in str(request.accept_mimetypes.best))
                    or (request.path or "").endswith("/shorten")
                    or "/api/" in (request.path or "")
                )
                if wants_json:
                    from flask import jsonify
                    return jsonify({
                        "error": "Session expired at midnight. Please log in again.",
                        "login_required": True,
                    }), 401

                # C. Browser: redirect to login
                flash("Your session expired at midnight. Please log in again to continue.", "error")
                response = redirect(url_for('auth.login'))

                # D. [CRITICAL FIX] Manually delete the 'Remember Me' cookie!
                response.delete_cookie('remember_token')

                return response

    return app



