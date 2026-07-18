from flask import render_template, request, jsonify, current_app
from flask_login import login_required, current_user
from app.extensions import db
from app.models import PasswordVaultEntry
from . import bp


def ensure_vault_table():
    try:
        PasswordVaultEntry.__table__.create(bind=db.engine, checkfirst=True)
    except Exception as e:
        current_app.logger.warning("ensure_vault_table: %s", e)


@bp.route("/")
@login_required
def index():
    ensure_vault_table()
    return render_template("index_vault.html")


@bp.route("/api/list", methods=["GET"])
@login_required
def list_passwords():
    ensure_vault_table()
    try:
        rows = (
            PasswordVaultEntry.query.filter_by(user_id=current_user.id)
            .order_by(PasswordVaultEntry.site_name.asc())
            .all()
        )
        data = [
            {
                "id": r.id,
                "site_name": r.site_name or "",
                "username": r.username or "",
                "encrypted_password": r.encrypted_password or "",
                "iv": r.iv or "",
            }
            for r in rows
        ]
        return jsonify(data)
    except Exception as e:
        current_app.logger.exception("vault list: %s", e)
        return jsonify({"error": "Could not load vault."}), 500


@bp.route("/api/add", methods=["POST"])
@login_required
def add_password():
    ensure_vault_table()
    data = request.get_json(silent=True) or {}
    site = (data.get("site_name") or "").strip()
    user = (data.get("username") or "").strip()
    enc = data.get("encrypted_password") or ""
    iv = data.get("iv") or ""
    if not site or not enc or not iv:
        return jsonify({"error": "Site and encrypted password are required."}), 400
    try:
        row = PasswordVaultEntry(
            user_id=current_user.id,
            site_name=site[:255],
            username=user[:255] if user else "",
            encrypted_password=enc,
            iv=iv[:64],
        )
        db.session.add(row)
        db.session.commit()
        return jsonify({"success": True, "id": row.id})
    except Exception as e:
        db.session.rollback()
        current_app.logger.exception("vault add: %s", e)
        return jsonify({"error": "Could not save entry."}), 500


@bp.route("/api/update", methods=["POST"])
@login_required
def update_password():
    ensure_vault_table()
    data = request.get_json(silent=True) or {}
    try:
        entry_id = int(data.get("id"))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid entry id."}), 400
    site = (data.get("site_name") or "").strip()
    user = (data.get("username") or "").strip()
    enc = data.get("encrypted_password") or ""
    iv = data.get("iv") or ""
    if not site or not enc or not iv:
        return jsonify({"error": "Site and encrypted password are required."}), 400
    try:
        row = PasswordVaultEntry.query.filter_by(
            id=entry_id, user_id=current_user.id
        ).first()
        if not row:
            return jsonify({"error": "Entry not found."}), 404
        row.site_name = site[:255]
        row.username = user[:255] if user else ""
        row.encrypted_password = enc
        row.iv = iv[:64]
        db.session.commit()
        return jsonify({"success": True})
    except Exception as e:
        db.session.rollback()
        current_app.logger.exception("vault update: %s", e)
        return jsonify({"error": "Could not update entry."}), 500


@bp.route("/api/delete/<int:entry_id>", methods=["DELETE", "POST"])
@login_required
def delete_password(entry_id):
    ensure_vault_table()
    try:
        row = PasswordVaultEntry.query.filter_by(
            id=entry_id, user_id=current_user.id
        ).first()
        if not row:
            return jsonify({"error": "Entry not found."}), 404
        db.session.delete(row)
        db.session.commit()
        return jsonify({"success": True})
    except Exception as e:
        db.session.rollback()
        current_app.logger.exception("vault delete: %s", e)
        return jsonify({"error": "Could not delete entry."}), 500
