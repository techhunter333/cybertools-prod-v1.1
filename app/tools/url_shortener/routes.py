import re
import string
import random
from flask import render_template, request, redirect, jsonify, current_app, url_for
from flask_login import login_required, current_user
from app.extensions import db
from app.models import ShortUrl

from . import bp


def ensure_short_urls_table():
    """Create short_urls if missing (local SQLite often lacks the MySQL dump tables)."""
    try:
        ShortUrl.__table__.create(bind=db.engine, checkfirst=True)
    except Exception as e:
        current_app.logger.warning("ensure_short_urls_table: %s", e)


def generate_short_code(length=6):
    chars = string.ascii_letters + string.digits
    for _ in range(40):
        code = "".join(random.choice(chars) for _ in range(length))
        if not ShortUrl.query.filter_by(short_code=code).first():
            return code
    # Extremely unlikely fallback
    return "".join(random.choice(chars) for _ in range(length + 4))


def normalize_url(raw):
    url = (raw or "").strip()
    if not url:
        return None, "URL is required."
    # Allow users to paste without scheme
    if not re.match(r"^https?://", url, re.I):
        if re.match(r"^[\w.-]+\.[a-z]{2,}", url, re.I) or url.startswith("localhost"):
            url = "https://" + url
        else:
            return None, "Invalid URL. Use a full link like https://example.com/path"
    if len(url) > 2000:
        return None, "URL is too long (max 2000 characters)."
    return url, None


@bp.route("/")
@login_required
def index():
    ensure_short_urls_table()
    return render_template("index_shortener.html")


@bp.route("/shorten", methods=["POST"])
@login_required
def shorten_url():
    ensure_short_urls_table()
    try:
        data = request.get_json(silent=True)
        if data is None:
            # Also accept form-encoded fallback
            data = request.form.to_dict() if request.form else {}
        long_url, err = normalize_url(data.get("long_url") or data.get("url") or "")
        if err:
            return jsonify({"error": err}), 400

        short_code = generate_short_code()
        row = ShortUrl(
            user_id=current_user.id if current_user.is_authenticated else None,
            short_code=short_code,
            long_url=long_url,
        )
        db.session.add(row)
        db.session.commit()

        short_url = url_for(
            "url_shortener.redirect_to_url",
            short_code=short_code,
            _external=True,
        )
        return jsonify({"short_url": short_url, "short_code": short_code})
    except Exception as e:
        db.session.rollback()
        current_app.logger.exception("Error creating short URL: %s", e)
        # Always JSON — never an HTML error page for this API
        return jsonify({"error": "Could not create short URL. Please try again."}), 500


@bp.route("/<string:short_code>")
def redirect_to_url(short_code):
    # Reserved path segments that are not short codes
    if short_code in ("shorten", "static", "api"):
        return jsonify({"error": "Not found"}), 404
    try:
        ensure_short_urls_table()
        row = ShortUrl.query.filter_by(short_code=short_code).first()
        if row and row.long_url:
            return redirect(row.long_url)
    except Exception as e:
        current_app.logger.exception("Redirect lookup failed: %s", e)
    return "URL not found", 404
