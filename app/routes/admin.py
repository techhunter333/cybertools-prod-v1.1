"""Admin control panel — overview, users, inbox, newsletter, activity, content, health."""
from __future__ import annotations

import csv
import io
import os
import shutil
from datetime import datetime, timedelta
from functools import wraps

import psutil
from flask import (
    Blueprint,
    Response,
    current_app,
    flash,
    jsonify,
    redirect,
    render_template,
    request,
    url_for,
)
from flask_login import current_user, login_required
from sqlalchemy import distinct, func, or_, text
from sqlalchemy.exc import OperationalError

from app.extensions import db
from app.models import (
    ActivityLog,
    AdminAuditLog,
    ContactMessage,
    EncryptedFile,
    Favorite,
    Newsletter,
    PasswordVaultEntry,
    Paste,
    ShortUrl,
    SiteAnnouncement,
    SiteVisit,
    User,
)

bp = Blueprint("admin", __name__, url_prefix="/admin")

# Tool usage keyword → friendly name for charts
TOOL_ACTION_MAP = [
    ("vault", "Password Vault"),
    ("paste", "Pastebin"),
    ("short", "URL Shortener"),
    ("file share", "File Share"),
    ("file-share", "File Share"),
    ("encrypt", "Crypto / Encrypt"),
    ("threat", "Threat Lookup"),
    ("whois", "WHOIS"),
    ("hash", "Hashing"),
    ("qr", "QR Generator"),
    ("redirect", "Redirect Tracer"),
    ("login", "Auth"),
    ("logged", "Auth"),
    ("favorite", "Favorites"),
    ("register", "Auth"),
]


def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not current_user.is_authenticated or not current_user.is_admin:
            flash("Access denied. Admin privileges required.", "error")
            return redirect(url_for("main.dashboard"))
        if getattr(current_user, "is_disabled", False):
            flash("Account disabled.", "error")
            return redirect(url_for("auth.logout"))
        return f(*args, **kwargs)

    return decorated_function


def ensure_admin_schema():
    """Create new tables and add columns missing from older SQLite DBs."""
    try:
        SiteAnnouncement.__table__.create(bind=db.engine, checkfirst=True)
        AdminAuditLog.__table__.create(bind=db.engine, checkfirst=True)
    except Exception as e:
        current_app.logger.warning("ensure admin tables: %s", e)

    # SQLite / MySQL-friendly column adds (ignore if already present)
    alters = [
        ("users", "is_disabled", "BOOLEAN DEFAULT 0"),
        ("users", "auth_provider", "VARCHAR(20) DEFAULT 'local'"),
        ("users", "password_set", "BOOLEAN DEFAULT 1"),
        ("contact_messages", "is_read", "BOOLEAN DEFAULT 0"),
    ]
    for table, col, coltype in alters:
        try:
            db.session.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {coltype}"))
            db.session.commit()
        except Exception:
            db.session.rollback()


def audit(action: str, target: str | None = None, details: str | None = None):
    try:
        ensure_admin_schema()
        row = AdminAuditLog(
            admin_id=current_user.id,
            action=action,
            target=(target or "")[:255] or None,
            details=details,
            ip_address=request.remote_addr,
            created_at=datetime.utcnow(),
        )
        db.session.add(row)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        current_app.logger.warning("admin audit: %s", e)


def admin_count() -> int:
    return User.query.filter_by(is_admin=True).count()


def safe_count(model):
    try:
        return model.query.count()
    except Exception:
        return 0


def map_tool_label(action: str) -> str:
    a = (action or "").lower()
    for key, label in TOOL_ACTION_MAP:
        if key in a:
            return label
    # Truncate raw action for chart label
    raw = (action or "Other").strip()
    return raw[:28] + ("…" if len(raw) > 28 else "")


def get_upload_dir_size() -> int:
    try:
        path = os.path.join(current_app.instance_path, "encrypted_uploads")
        if not os.path.isdir(path):
            return 0
        total = 0
        for root, _dirs, files in os.walk(path):
            for name in files:
                try:
                    total += os.path.getsize(os.path.join(root, name))
                except OSError:
                    pass
        return total
    except Exception:
        return 0


def get_db_size() -> int:
    try:
        uri = current_app.config.get("SQLALCHEMY_DATABASE_URI") or ""
        if uri.startswith("sqlite:///"):
            path = uri.replace("sqlite:///", "", 1)
            if os.path.isfile(path):
                return os.path.getsize(path)
        # instance path default
        for name in ("site.db", "app.db", "cybersuite.db", "local.db"):
            p = os.path.join(current_app.instance_path, name)
            if os.path.isfile(p):
                return os.path.getsize(p)
    except Exception:
        pass
    return 0


def human_bytes(n: int) -> str:
    n = float(n or 0)
    for unit in ("B", "KB", "MB", "GB"):
        if n < 1024:
            return f"{n:.1f} {unit}" if unit != "B" else f"{int(n)} B"
        n /= 1024.0
    return f"{n:.1f} TB"


def active_announcement():
    try:
        ensure_admin_schema()
        return (
            SiteAnnouncement.query.filter_by(is_active=True)
            .order_by(SiteAnnouncement.updated_at.desc())
            .first()
        )
    except Exception:
        return None


# ---------------------------------------------------------------------------
# Overview
# ---------------------------------------------------------------------------
@bp.route("/")
@login_required
@admin_required
def index():
    ensure_admin_schema()
    total_users = User.query.count()
    total_logs = safe_count(ActivityLog)
    verified = User.query.filter_by(is_verified=True).count()
    unverified = total_users - verified
    disabled = User.query.filter_by(is_disabled=True).count() if hasattr(User, "is_disabled") else 0
    admins = admin_count()
    try:
        unread_msgs = ContactMessage.query.filter(
            or_(ContactMessage.is_read.is_(False), ContactMessage.is_read.is_(None))
        ).count()
    except Exception:
        try:
            unread_msgs = ContactMessage.query.count()
        except Exception:
            unread_msgs = 0

    cpu_percent = psutil.cpu_percent(interval=None)
    ram_percent = psutil.virtual_memory().percent
    short_url_count = safe_count(ShortUrl)
    paste_count = safe_count(Paste)
    file_count = safe_count(EncryptedFile)
    newsletter_count = safe_count(Newsletter)
    vault_entries = safe_count(PasswordVaultEntry)

    # Visits
    try:
        now_utc = datetime.utcnow()
        start_today = now_utc.replace(hour=0, minute=0, second=0, microsecond=0)
        week_ago = now_utc - timedelta(days=7)
        visits_today = SiteVisit.query.filter(SiteVisit.timestamp >= start_today).count()
        visits_week = SiteVisit.query.filter(SiteVisit.timestamp >= week_ago).count()
        visits_unique = (
            db.session.query(func.count(distinct(SiteVisit.ip_address))).scalar() or 0
        )
    except Exception:
        visits_today = visits_week = visits_unique = 0

    try:
        failed_login_like = (
            ActivityLog.query.filter(
                or_(
                    ActivityLog.action.ilike("%fail%login%"),
                    ActivityLog.action.ilike("%login%fail%"),
                    ActivityLog.action.ilike("%invalid%password%"),
                    ActivityLog.action.ilike("%failed%"),
                )
            ).count()
        )
    except Exception:
        failed_login_like = 0

    recent_logs = (
        db.session.query(ActivityLog, User)
        .join(User)
        .order_by(ActivityLog.timestamp.desc())
        .limit(8)
        .all()
    )

    recent_msgs = (
        ContactMessage.query.order_by(ContactMessage.created_at.desc()).limit(5).all()
    )

    ann = active_announcement()

    return render_template(
        "admin/dashboard.html",
        total_users=total_users,
        total_logs=total_logs,
        verified=verified,
        unverified=unverified,
        disabled=disabled,
        admins=admins,
        unread_msgs=unread_msgs,
        cpu_percent=cpu_percent,
        ram_percent=ram_percent,
        short_url_count=short_url_count,
        paste_count=paste_count,
        file_count=file_count,
        newsletter_count=newsletter_count,
        vault_entries=vault_entries,
        visits_today=visits_today,
        visits_week=visits_week,
        visits_unique=visits_unique,
        failed_login_like=failed_login_like,
        recent_logs=recent_logs,
        recent_msgs=recent_msgs,
        announcement=ann,
        db_size=human_bytes(get_db_size()),
        upload_size=human_bytes(get_upload_dir_size()),
        active_nav="overview",
    )


# ---------------------------------------------------------------------------
# Users
# ---------------------------------------------------------------------------
@bp.route("/users")
@login_required
@admin_required
def users():
    ensure_admin_schema()
    q = (request.args.get("q") or "").strip()
    sort = (request.args.get("sort") or "id").lower()
    direction = (request.args.get("dir") or "desc").lower()
    page = max(1, int(request.args.get("page") or 1))
    per_page = 25

    query = User.query
    if q:
        query = query.filter(
            or_(User.username.ilike(f"%{q}%"), User.email.ilike(f"%{q}%"))
        )

    sort_map = {
        "id": User.id,
        "username": User.username,
        "email": User.email,
        "joined": User.created_at,
        "verified": User.is_verified,
        "admin": User.is_admin,
    }
    col = sort_map.get(sort, User.id)
    query = query.order_by(col.asc() if direction == "asc" else col.desc())

    total = query.count()
    pages = max(1, (total + per_page - 1) // per_page)
    page = min(page, pages)
    users_list = query.offset((page - 1) * per_page).limit(per_page).all()

    return render_template(
        "admin/users.html",
        users=users_list,
        search_query=q,
        sort=sort,
        direction=direction,
        page=page,
        pages=pages,
        total=total,
        active_nav="users",
    )


@bp.route("/users/<int:user_id>")
@login_required
@admin_required
def user_detail(user_id):
    ensure_admin_schema()
    user = User.query.get_or_404(user_id)
    logs = (
        ActivityLog.query.filter_by(user_id=user.id)
        .order_by(ActivityLog.timestamp.desc())
        .limit(50)
        .all()
    )
    favs = Favorite.query.filter_by(user_id=user.id).all()
    try:
        vault_n = PasswordVaultEntry.query.filter_by(user_id=user.id).count()
    except Exception:
        vault_n = 0
    try:
        shorts = ShortUrl.query.filter_by(user_id=user.id).count()
    except Exception:
        shorts = 0

    return render_template(
        "admin/user_detail.html",
        user=user,
        logs=logs,
        favs=favs,
        vault_n=vault_n,
        shorts=shorts,
        active_nav="users",
    )


@bp.route("/users/<int:user_id>/toggle-verified", methods=["POST"])
@login_required
@admin_required
def toggle_verified(user_id):
    user = User.query.get_or_404(user_id)
    user.is_verified = not bool(user.is_verified)
    db.session.commit()
    audit("toggle_verified", f"user:{user.id}", f"is_verified={user.is_verified}")
    flash(f"{user.username}: verified = {user.is_verified}", "success")
    return redirect(request.referrer or url_for("admin.user_detail", user_id=user_id))


@bp.route("/users/<int:user_id>/toggle-admin", methods=["POST"])
@login_required
@admin_required
def toggle_admin(user_id):
    user = User.query.get_or_404(user_id)
    if user.id == current_user.id and user.is_admin:
        flash("You cannot remove your own admin flag here.", "error")
        return redirect(request.referrer or url_for("admin.user_detail", user_id=user_id))
    if user.is_admin and admin_count() <= 1:
        flash("Cannot demote the last admin.", "error")
        return redirect(request.referrer or url_for("admin.user_detail", user_id=user_id))
    user.is_admin = not bool(user.is_admin)
    db.session.commit()
    audit("toggle_admin", f"user:{user.id}", f"is_admin={user.is_admin}")
    flash(f"{user.username}: admin = {user.is_admin}", "success")
    return redirect(request.referrer or url_for("admin.user_detail", user_id=user_id))


@bp.route("/users/<int:user_id>/toggle-disabled", methods=["POST"])
@login_required
@admin_required
def toggle_disabled(user_id):
    ensure_admin_schema()
    user = User.query.get_or_404(user_id)
    if user.id == current_user.id:
        flash("You cannot disable yourself.", "error")
        return redirect(request.referrer or url_for("admin.user_detail", user_id=user_id))
    if user.is_admin and not user.is_disabled and admin_count() <= 1:
        flash("Cannot disable the last admin.", "error")
        return redirect(request.referrer or url_for("admin.user_detail", user_id=user_id))
    user.is_disabled = not bool(getattr(user, "is_disabled", False))
    db.session.commit()
    audit("toggle_disabled", f"user:{user.id}", f"is_disabled={user.is_disabled}")
    flash(f"{user.username}: disabled = {user.is_disabled}", "success")
    return redirect(request.referrer or url_for("admin.user_detail", user_id=user_id))


@bp.route("/delete-user/<int:user_id>", methods=["POST"])
@login_required
@admin_required
def delete_user(user_id):
    if user_id == current_user.id:
        flash("You cannot delete yourself!", "error")
        return redirect(url_for("admin.users"))

    user = User.query.get_or_404(user_id)
    if user.is_admin and admin_count() <= 1:
        flash("Cannot delete the last admin.", "error")
        return redirect(url_for("admin.users"))

    uname = user.username
    try:
        Favorite.query.filter_by(user_id=user_id).delete(synchronize_session=False)
        ActivityLog.query.filter_by(user_id=user_id).delete(synchronize_session=False)
        try:
            PasswordVaultEntry.query.filter_by(user_id=user_id).delete(
                synchronize_session=False
            )
        except Exception:
            pass
        try:
            ShortUrl.query.filter_by(user_id=user_id).update(
                {ShortUrl.user_id: None}, synchronize_session=False
            )
        except Exception:
            pass
        db.session.delete(user)
        db.session.commit()
        audit("delete_user", f"user:{user_id}", uname)
        flash(f"User {uname} deleted.", "success")
    except Exception as e:
        db.session.rollback()
        current_app.logger.exception("delete user: %s", e)
        flash("Could not delete user.", "error")
    return redirect(url_for("admin.users"))


# ---------------------------------------------------------------------------
# Inbox (contact)
# ---------------------------------------------------------------------------
@bp.route("/inbox")
@login_required
@admin_required
def inbox():
    ensure_admin_schema()
    filter_q = (request.args.get("filter") or "all").lower()
    page = max(1, int(request.args.get("page") or 1))
    per_page = 20
    query = ContactMessage.query
    if filter_q == "unread":
        try:
            query = query.filter(
                or_(ContactMessage.is_read.is_(False), ContactMessage.is_read.is_(None))
            )
        except Exception:
            pass
    elif filter_q == "read":
        try:
            query = query.filter(ContactMessage.is_read.is_(True))
        except Exception:
            pass
    query = query.order_by(ContactMessage.created_at.desc())
    total = query.count()
    pages = max(1, (total + per_page - 1) // per_page)
    page = min(page, pages)
    messages = query.offset((page - 1) * per_page).limit(per_page).all()
    return render_template(
        "admin/inbox.html",
        messages=messages,
        filter_q=filter_q,
        page=page,
        pages=pages,
        total=total,
        active_nav="inbox",
    )


@bp.route("/inbox/<int:msg_id>")
@login_required
@admin_required
def inbox_view(msg_id):
    ensure_admin_schema()
    msg = ContactMessage.query.get_or_404(msg_id)
    try:
        if not msg.is_read:
            msg.is_read = True
            db.session.commit()
    except Exception:
        db.session.rollback()
    return render_template("admin/inbox_view.html", msg=msg, active_nav="inbox")


@bp.route("/inbox/<int:msg_id>/read", methods=["POST"])
@login_required
@admin_required
def inbox_mark_read(msg_id):
    ensure_admin_schema()
    msg = ContactMessage.query.get_or_404(msg_id)
    msg.is_read = True
    db.session.commit()
    audit("inbox_mark_read", f"msg:{msg_id}")
    return redirect(request.referrer or url_for("admin.inbox"))


@bp.route("/inbox/<int:msg_id>/unread", methods=["POST"])
@login_required
@admin_required
def inbox_mark_unread(msg_id):
    ensure_admin_schema()
    msg = ContactMessage.query.get_or_404(msg_id)
    msg.is_read = False
    db.session.commit()
    return redirect(request.referrer or url_for("admin.inbox"))


@bp.route("/inbox/<int:msg_id>/delete", methods=["POST"])
@login_required
@admin_required
def inbox_delete(msg_id):
    msg = ContactMessage.query.get_or_404(msg_id)
    db.session.delete(msg)
    db.session.commit()
    audit("inbox_delete", f"msg:{msg_id}")
    flash("Message deleted.", "success")
    return redirect(url_for("admin.inbox"))


@bp.route("/inbox/mark-all-read", methods=["POST"])
@login_required
@admin_required
def inbox_mark_all_read():
    ensure_admin_schema()
    try:
        ContactMessage.query.update({ContactMessage.is_read: True})
        db.session.commit()
        audit("inbox_mark_all_read")
        flash("All messages marked read.", "success")
    except Exception as e:
        db.session.rollback()
        flash("Could not update messages.", "error")
        current_app.logger.warning("%s", e)
    return redirect(url_for("admin.inbox"))


# ---------------------------------------------------------------------------
# Newsletter
# ---------------------------------------------------------------------------
@bp.route("/newsletter")
@login_required
@admin_required
def newsletter():
    subs = Newsletter.query.order_by(Newsletter.subscribed_at.desc()).all()
    return render_template(
        "admin/newsletter.html", subs=subs, active_nav="newsletter"
    )


@bp.route("/newsletter/export.csv")
@login_required
@admin_required
def newsletter_export():
    subs = Newsletter.query.order_by(Newsletter.subscribed_at.desc()).all()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["email", "subscribed_at"])
    for s in subs:
        w.writerow([s.email, s.subscribed_at.isoformat() if s.subscribed_at else ""])
    audit("newsletter_export", details=f"count={len(subs)}")
    return Response(
        buf.getvalue(),
        mimetype="text/csv",
        headers={
            "Content-Disposition": "attachment; filename=newsletter_subscribers.csv"
        },
    )


@bp.route("/newsletter/<int:sub_id>/delete", methods=["POST"])
@login_required
@admin_required
def newsletter_delete(sub_id):
    sub = Newsletter.query.get_or_404(sub_id)
    email = sub.email
    db.session.delete(sub)
    db.session.commit()
    audit("newsletter_delete", email)
    flash(f"Removed {email}.", "success")
    return redirect(url_for("admin.newsletter"))


# ---------------------------------------------------------------------------
# Activity log
# ---------------------------------------------------------------------------
@bp.route("/activity")
@login_required
@admin_required
def activity():
    q = (request.args.get("q") or "").strip()
    user_q = (request.args.get("user") or "").strip()
    page = max(1, int(request.args.get("page") or 1))
    per_page = 40

    query = db.session.query(ActivityLog, User).join(User)
    if q:
        query = query.filter(
            or_(
                ActivityLog.action.ilike(f"%{q}%"),
                ActivityLog.ip_address.ilike(f"%{q}%"),
            )
        )
    if user_q:
        query = query.filter(
            or_(User.username.ilike(f"%{user_q}%"), User.email.ilike(f"%{user_q}%"))
        )
    query = query.order_by(ActivityLog.timestamp.desc())
    total = query.count()
    pages = max(1, (total + per_page - 1) // per_page)
    page = min(page, pages)
    rows = query.offset((page - 1) * per_page).limit(per_page).all()

    return render_template(
        "admin/activity.html",
        rows=rows,
        q=q,
        user_q=user_q,
        page=page,
        pages=pages,
        total=total,
        active_nav="activity",
    )


@bp.route("/activity/export.csv")
@login_required
@admin_required
def activity_export():
    q = (request.args.get("q") or "").strip()
    user_q = (request.args.get("user") or "").strip()
    query = db.session.query(ActivityLog, User).join(User)
    if q:
        query = query.filter(
            or_(
                ActivityLog.action.ilike(f"%{q}%"),
                ActivityLog.ip_address.ilike(f"%{q}%"),
            )
        )
    if user_q:
        query = query.filter(
            or_(User.username.ilike(f"%{user_q}%"), User.email.ilike(f"%{user_q}%"))
        )
    rows = query.order_by(ActivityLog.timestamp.desc()).limit(5000).all()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["id", "username", "email", "action", "ip", "timestamp"])
    for log, user in rows:
        w.writerow(
            [
                log.id,
                user.username,
                user.email,
                log.action,
                log.ip_address or "",
                log.timestamp.isoformat() if log.timestamp else "",
            ]
        )
    audit("activity_export", details=f"rows={len(rows)}")
    return Response(
        buf.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=activity_log.csv"},
    )


# ---------------------------------------------------------------------------
# Content: pastes, files, short urls
# ---------------------------------------------------------------------------
@bp.route("/content")
@login_required
@admin_required
def content():
    ensure_admin_schema()
    now = datetime.utcnow()
    pastes = Paste.query.order_by(Paste.created_at.desc()).limit(100).all()
    files = EncryptedFile.query.order_by(EncryptedFile.created_at.desc()).limit(100).all()
    shorts = ShortUrl.query.order_by(ShortUrl.created_at.desc()).limit(100).all()

    def is_expired(exp):
        if not exp:
            return False
        if exp.tzinfo is not None:
            exp = exp.replace(tzinfo=None)
        return exp < now

    paste_expired = sum(1 for p in Paste.query.all() if is_expired(p.expires_at))
    file_expired = sum(1 for f in EncryptedFile.query.all() if is_expired(f.expires_at))

    return render_template(
        "admin/content.html",
        pastes=pastes,
        files=files,
        shorts=shorts,
        paste_total=safe_count(Paste),
        file_total=safe_count(EncryptedFile),
        short_total=safe_count(ShortUrl),
        paste_expired=paste_expired,
        file_expired=file_expired,
        active_nav="content",
    )


@bp.route("/content/paste/<paste_id>/delete", methods=["POST"])
@login_required
@admin_required
def content_delete_paste(paste_id):
    p = Paste.query.get_or_404(paste_id)
    db.session.delete(p)
    db.session.commit()
    audit("delete_paste", paste_id)
    flash("Paste metadata deleted.", "success")
    return redirect(url_for("admin.content"))


@bp.route("/content/file/<file_id>/delete", methods=["POST"])
@login_required
@admin_required
def content_delete_file(file_id):
    f = EncryptedFile.query.get_or_404(file_id)
    path = os.path.join(current_app.instance_path, "encrypted_uploads", f.filepath or "")
    try:
        if f.filepath and os.path.isfile(path):
            os.remove(path)
    except OSError:
        pass
    db.session.delete(f)
    db.session.commit()
    audit("delete_file", file_id)
    flash("Shared file removed.", "success")
    return redirect(url_for("admin.content"))


@bp.route("/content/short/<int:sid>/delete", methods=["POST"])
@login_required
@admin_required
def content_delete_short(sid):
    s = ShortUrl.query.get_or_404(sid)
    code = s.short_code
    db.session.delete(s)
    db.session.commit()
    audit("delete_short_url", code)
    flash(f"Short link /s/{code} deleted.", "success")
    return redirect(url_for("admin.content"))


@bp.route("/content/purge-expired", methods=["POST"])
@login_required
@admin_required
def content_purge_expired():
    now = datetime.utcnow()
    n_p = n_f = 0
    for p in Paste.query.all():
        exp = p.expires_at
        if exp and (exp.replace(tzinfo=None) if exp.tzinfo else exp) < now:
            db.session.delete(p)
            n_p += 1
    for f in EncryptedFile.query.all():
        exp = f.expires_at
        if exp and (exp.replace(tzinfo=None) if exp.tzinfo else exp) < now:
            path = os.path.join(
                current_app.instance_path, "encrypted_uploads", f.filepath or ""
            )
            try:
                if f.filepath and os.path.isfile(path):
                    os.remove(path)
            except OSError:
                pass
            db.session.delete(f)
            n_f += 1
    db.session.commit()
    audit("purge_expired", details=f"pastes={n_p} files={n_f}")
    flash(f"Purged {n_p} pastes and {n_f} files.", "success")
    return redirect(url_for("admin.content"))


# ---------------------------------------------------------------------------
# Health / security / announcement / audit
# ---------------------------------------------------------------------------
@bp.route("/health")
@login_required
@admin_required
def health():
    ensure_admin_schema()
    vm = psutil.virtual_memory()
    disk = shutil.disk_usage(current_app.instance_path or os.getcwd())
    boot = datetime.fromtimestamp(psutil.boot_time()) if hasattr(psutil, "boot_time") else None
    return render_template(
        "admin/health.html",
        cpu=psutil.cpu_percent(interval=0.2),
        ram=vm.percent,
        ram_used=human_bytes(vm.used),
        ram_total=human_bytes(vm.total),
        disk_percent=round(disk.used / disk.total * 100, 1) if disk.total else 0,
        disk_used=human_bytes(disk.used),
        disk_total=human_bytes(disk.total),
        db_size=human_bytes(get_db_size()),
        upload_size=human_bytes(get_upload_dir_size()),
        paste_count=safe_count(Paste),
        file_count=safe_count(EncryptedFile),
        short_count=safe_count(ShortUrl),
        vault_count=safe_count(PasswordVaultEntry),
        version=current_app.config.get("APP_VERSION", "1.1"),
        boot=boot,
        active_nav="health",
    )


@bp.route("/security")
@login_required
@admin_required
def security():
    ensure_admin_schema()
    unverified = User.query.filter_by(is_verified=False).count()
    disabled = User.query.filter_by(is_disabled=True).count()
    admins = User.query.filter_by(is_admin=True).all()
    failed = (
        ActivityLog.query.filter(
            or_(
                ActivityLog.action.ilike("%fail%"),
                ActivityLog.action.ilike("%invalid%"),
                ActivityLog.action.ilike("%denied%"),
            )
        )
        .order_by(ActivityLog.timestamp.desc())
        .limit(30)
        .all()
    )
    # Attach usernames
    fail_rows = []
    for log in failed:
        u = User.query.get(log.user_id)
        fail_rows.append((log, u))

    return render_template(
        "admin/security.html",
        unverified=unverified,
        disabled=disabled,
        admins=admins,
        fail_rows=fail_rows,
        admin_n=len(admins),
        active_nav="security",
    )


@bp.route("/announcement", methods=["GET", "POST"])
@login_required
@admin_required
def announcement():
    ensure_admin_schema()
    ann = SiteAnnouncement.query.order_by(SiteAnnouncement.id.asc()).first()
    if request.method == "POST":
        message = (request.form.get("message") or "").strip()[:500]
        level = (request.form.get("level") or "info").strip().lower()
        if level not in ("info", "warn", "danger"):
            level = "info"
        is_active = request.form.get("is_active") == "on"
        if not ann:
            ann = SiteAnnouncement(message=message or " ", is_active=False)
            db.session.add(ann)
        ann.message = message
        ann.level = level
        ann.is_active = bool(is_active and message)
        ann.updated_at = datetime.utcnow()
        ann.updated_by = current_user.id
        db.session.commit()
        audit(
            "update_announcement",
            details=f"active={ann.is_active} level={ann.level}",
        )
        flash("Announcement saved.", "success")
        return redirect(url_for("admin.announcement"))

    return render_template(
        "admin/announcement.html", ann=ann, active_nav="announcement"
    )


@bp.route("/audit")
@login_required
@admin_required
def audit_log():
    ensure_admin_schema()
    page = max(1, int(request.args.get("page") or 1))
    per_page = 40
    query = AdminAuditLog.query.order_by(AdminAuditLog.created_at.desc())
    total = query.count()
    pages = max(1, (total + per_page - 1) // per_page)
    page = min(page, pages)
    rows = query.offset((page - 1) * per_page).limit(per_page).all()
    # resolve admin names
    admin_ids = {r.admin_id for r in rows}
    names = {
        u.id: u.username
        for u in User.query.filter(User.id.in_(admin_ids)).all()
    } if admin_ids else {}
    return render_template(
        "admin/audit.html",
        rows=rows,
        names=names,
        page=page,
        pages=pages,
        total=total,
        active_nav="audit",
    )


# ---------------------------------------------------------------------------
# APIs (charts + live stats)
# ---------------------------------------------------------------------------
@bp.route("/api/stats")
@login_required
@admin_required
def system_stats():
    return jsonify(
        {
            "cpu": psutil.cpu_percent(interval=0.3),
            "ram": psutil.virtual_memory().percent,
        }
    )


@bp.route("/api/analytics")
@login_required
@admin_required
def analytics_data():
    dates = []
    counts = []
    today = datetime.utcnow().date()
    for i in range(6, -1, -1):
        date = today - timedelta(days=i)
        count = User.query.filter(func.date(User.created_at) == date).count()
        dates.append(date.strftime("%b %d"))
        counts.append(count)

    # Visits last 7 days
    visit_labels = []
    visit_data = []
    for i in range(6, -1, -1):
        date = today - timedelta(days=i)
        start = datetime.combine(date, datetime.min.time())
        end = start + timedelta(days=1)
        try:
            n = SiteVisit.query.filter(
                SiteVisit.timestamp >= start, SiteVisit.timestamp < end
            ).count()
        except Exception:
            n = 0
        visit_labels.append(date.strftime("%b %d"))
        visit_data.append(n)

    # Tool popularity from activity (mapped)
    raw = (
        db.session.query(ActivityLog.action, func.count(ActivityLog.id))
        .filter(ActivityLog.action.notlike("%User Logged%"))
        .group_by(ActivityLog.action)
        .order_by(func.count(ActivityLog.id).desc())
        .limit(40)
        .all()
    )
    bucket: dict[str, int] = {}
    for action, cnt in raw:
        label = map_tool_label(action)
        bucket[label] = bucket.get(label, 0) + int(cnt)
    # top 5 buckets
    top = sorted(bucket.items(), key=lambda x: x[1], reverse=True)[:5]
    tool_labels = [t[0] for t in top] or ["No Tool Usage"]
    tool_data = [t[1] for t in top] or [1]

    # Favorites ranking
    fav_rows = (
        db.session.query(Favorite.tool_name, func.count(Favorite.id))
        .group_by(Favorite.tool_name)
        .order_by(func.count(Favorite.id).desc())
        .limit(5)
        .all()
    )
    fav_labels = [r[0] or "Unknown" for r in fav_rows]
    fav_data = [int(r[1]) for r in fav_rows]

    return jsonify(
        {
            "growth_labels": dates,
            "growth_data": counts,
            "visit_labels": visit_labels,
            "visit_data": visit_data,
            "tool_labels": tool_labels,
            "tool_data": tool_data,
            "fav_labels": fav_labels,
            "fav_data": fav_data,
        }
    )
