from flask import render_template, request, jsonify, current_app
import uuid
from datetime import datetime, timezone, timedelta
from flask_login import login_required, current_user
from app.extensions import db
from app.models import Paste
from . import bp


def ensure_pastes_table():
    try:
        Paste.__table__.create(bind=db.engine, checkfirst=True)
    except Exception as e:
        current_app.logger.warning("ensure_pastes_table: %s", e)


@bp.route("/")
@login_required
def index_pastebin():
    ensure_pastes_table()
    return render_template("pastebin_index.html")


@bp.route("/<uuid:paste_id>")
def view_paste_route(paste_id):
    return render_template("pastebin_view.html", paste_id=str(paste_id))


@bp.route("/api/create", methods=["POST"])
@login_required
def api_create_paste():
    ensure_pastes_table()
    data = request.get_json(silent=True) or {}
    if not data.get("encrypted_content"):
        return jsonify({"error": "No content."}), 400

    encrypted_content = data["encrypted_content"]
    expiration_key = data.get("expiration", "1_day")
    allowed_email = (data.get("allowed_email") or "").strip().lower() or None

    paste_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc)
    expiration_mapping = {
        "never": None,
        "10_minutes": timedelta(minutes=10),
        "1_hour": timedelta(hours=1),
        "1_day": timedelta(days=1),
        "1_week": timedelta(days=7),
    }
    delta = expiration_mapping.get(expiration_key, timedelta(days=1))
    expires_at = None if delta is None else created_at + delta
    if expiration_key == "never":
        expires_at = None

    try:
        row = Paste(
            id=paste_id,
            encrypted_content=encrypted_content,
            created_at=created_at.replace(tzinfo=None),
            expires_at=expires_at.replace(tzinfo=None) if expires_at else None,
            allowed_email=allowed_email,
        )
        db.session.add(row)
        db.session.commit()
        return jsonify({"success": True, "paste_id": paste_id})
    except Exception as e:
        db.session.rollback()
        current_app.logger.exception("paste create: %s", e)
        return jsonify({"error": "Could not create paste."}), 500


@bp.route("/api/get/<uuid:paste_id>", methods=["GET"])
def api_get_paste(paste_id):
    ensure_pastes_table()
    paste_id_str = str(paste_id)
    try:
        row = Paste.query.filter_by(id=paste_id_str).first()
    except Exception as e:
        current_app.logger.exception("paste get: %s", e)
        return jsonify({"error": "Could not load paste."}), 500

    if not row:
        return jsonify({"error": "Paste not found."}), 404

    if row.expires_at:
        exp = row.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < datetime.now(timezone.utc):
            return jsonify({"error": "Paste has expired."}), 410

    if row.allowed_email:
        if not current_user.is_authenticated:
            return jsonify({"error": "Login required.", "login_required": True}), 401
        if (current_user.email or "").lower() != row.allowed_email.lower():
            return jsonify({"error": "Access Denied: You are not the intended recipient."}), 403

    return jsonify({"encrypted_content": row.encrypted_content})
