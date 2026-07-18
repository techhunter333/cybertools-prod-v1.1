import os
import uuid
from datetime import datetime, timedelta, timezone
from flask import render_template, request, jsonify, send_file, current_app
from flask_login import login_required, current_user
from werkzeug.security import generate_password_hash, check_password_hash
from app.extensions import db
from app.models import EncryptedFile
from . import bp

UPLOAD_FOLDER = "encrypted_uploads"


def ensure_files_table():
    try:
        EncryptedFile.__table__.create(bind=db.engine, checkfirst=True)
    except Exception as e:
        current_app.logger.warning("ensure_files_table: %s", e)


def get_upload_path():
    path = os.path.join(current_app.instance_path, UPLOAD_FOLDER)
    if not os.path.exists(path):
        os.makedirs(path)
    return path


@bp.route("/")
@login_required
def index():
    ensure_files_table()
    return render_template("index_share.html")


@bp.route("/download/<file_id>")
def download_page(file_id):
    return render_template("download_share.html", file_id=file_id)


@bp.route("/api/upload", methods=["POST"])
@login_required
def upload_file():
    ensure_files_table()
    if "file" not in request.files:
        return jsonify({"error": "No file part"}), 400

    file = request.files["file"]
    original_name = request.form.get("filename") or file.filename or "file.enc"
    allowed_email = (request.form.get("allowed_email") or "").strip().lower() or None
    access_password = request.form.get("access_password", "")

    if file.filename == "":
        return jsonify({"error": "No selected file"}), 400

    file_id = str(uuid.uuid4())
    secure_name = f"{file_id}.enc"
    save_path = os.path.join(get_upload_path(), secure_name)
    file.save(save_path)

    expires_at = datetime.now(timezone.utc) + timedelta(days=1)
    password_hash = generate_password_hash(access_password) if access_password else None

    try:
        row = EncryptedFile(
            id=file_id,
            filename=original_name[:255],
            filepath=secure_name,
            created_at=datetime.now(timezone.utc).replace(tzinfo=None),
            expires_at=expires_at.replace(tzinfo=None),
            password_hash=password_hash,
            allowed_email=allowed_email,
        )
        db.session.add(row)
        db.session.commit()
        return jsonify({"success": True, "file_id": file_id})
    except Exception as e:
        db.session.rollback()
        current_app.logger.exception("file share upload: %s", e)
        try:
            if os.path.exists(save_path):
                os.remove(save_path)
        except Exception:
            pass
        return jsonify({"error": "Could not save file metadata."}), 500


@bp.route("/api/check-file/<file_id>", methods=["POST"])
def check_file_status(file_id):
    ensure_files_table()
    data = request.get_json(silent=True) or {}
    provided_password = data.get("password", "") or ""

    row = EncryptedFile.query.filter_by(id=file_id).first()
    if not row:
        return jsonify({"error": "File not found."}), 404

    if row.expires_at:
        exp = row.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < datetime.now(timezone.utc):
            return jsonify({"error": "File has expired."}), 410

    if row.allowed_email:
        if not current_user.is_authenticated:
            return jsonify({"error": "Login required.", "login_required": True}), 401
        if (current_user.email or "").lower() != row.allowed_email.lower():
            return jsonify({"error": "Access Denied: You are not the intended recipient."}), 403

    if row.password_hash:
        if not provided_password or not check_password_hash(row.password_hash, provided_password):
            # locked + password_required: frontend expects either field for the unlock UI
            return jsonify({
                "error": "Password required or incorrect.",
                "password_required": True,
                "locked": True,
            }), 401

    return jsonify(
        {
            "success": True,
            "filename": row.filename,
            "has_password": bool(row.password_hash),
        }
    )


@bp.route("/api/get-file/<file_id>", methods=["POST", "GET"])
def get_file(file_id):
    ensure_files_table()
    data = request.get_json(silent=True) or {}
    provided_password = data.get("password", "") or request.args.get("password", "")

    row = EncryptedFile.query.filter_by(id=file_id).first()
    if not row:
        return jsonify({"error": "File not found."}), 404

    if row.expires_at:
        exp = row.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < datetime.now(timezone.utc):
            return jsonify({"error": "File has expired."}), 410

    if row.allowed_email:
        if not current_user.is_authenticated:
            return jsonify({"error": "Login required.", "login_required": True}), 401
        if (current_user.email or "").lower() != row.allowed_email.lower():
            return jsonify({"error": "Access Denied."}), 403

    if row.password_hash:
        if not provided_password or not check_password_hash(row.password_hash, provided_password):
            return jsonify({"error": "Password required or incorrect."}), 401

    path = os.path.join(get_upload_path(), row.filepath)
    if not os.path.exists(path):
        return jsonify({"error": "File missing on server."}), 404

    return send_file(path, as_attachment=True, download_name=row.filename or "file.enc")
