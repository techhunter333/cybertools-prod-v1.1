from flask import Blueprint, render_template, request, jsonify, flash, redirect, url_for, make_response
# jsonify used by /health and favorites API
from flask_login import login_required, current_user
from app.extensions import db
from app.models import ActivityLog, Favorite, SiteVisit, ContactMessage, Newsletter
from datetime import datetime, timedelta
from sqlalchemy import func
import uuid
bp = Blueprint('main', __name__)

# --- HELPER: TRACK VISITOR (once per IP per day; skip if already tracked this session) ---
def track_visitor():
    from datetime import datetime, timedelta
    from app.models import SiteVisit
    from app.extensions import db
    from flask import session

    # Session fast-path — avoids a DB round-trip on every dashboard load
    today_key = datetime.utcnow().strftime("%Y-%m-%d")
    if session.get("visit_tracked_day") == today_key:
        return

    # 1. Get Real IP
    ip = request.headers.get('X-Forwarded-For', request.remote_addr)
    if ip:
        ip = ip.split(',')[0].strip()
    else:
        return # Cannot track without IP

    # 2. Calculate Midnight IST
    now_utc = datetime.utcnow()
    now_ist = now_utc + timedelta(hours=5, minutes=30)
    start_of_today_ist = now_ist.replace(hour=0, minute=0, second=0, microsecond=0)
    start_of_today_utc = start_of_today_ist - timedelta(hours=5, minutes=30)

    # 3. Check Database only if session did not already mark today
    existing_visit = SiteVisit.query.filter(
        SiteVisit.ip_address == ip,
        SiteVisit.timestamp >= start_of_today_utc
    ).first()

    # 4. If they haven't visited since midnight IST, record it
    if not existing_visit:
        new_visit = SiteVisit(ip_address=ip, timestamp=now_utc)
        db.session.add(new_visit)
        try:
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            print(f"Tracking error: {e}")
            return

    session["visit_tracked_day"] = today_key


# --- ROUTES ---

@bp.route('/')
@login_required
def dashboard():
    track_visitor()
    user_favorites = Favorite.query.filter_by(user_id=current_user.id).all()
    recent_logs = (
        ActivityLog.query.filter_by(user_id=current_user.id)
        .order_by(ActivityLog.timestamp.desc())
        .limit(5)
        .all()
    )
    return render_template(
        'dashboard.html',
        user_favorites=user_favorites,
        recent_logs=recent_logs,
    )

@bp.route('/activity')
@login_required
def activity():
    logs = ActivityLog.query.filter_by(user_id=current_user.id).order_by(ActivityLog.timestamp.desc()).limit(50).all()
    return render_template('activity.html', logs=logs)


@bp.route('/activity/export.csv')
@login_required
def activity_export_csv():
    import csv
    import io

    logs = (
        ActivityLog.query.filter_by(user_id=current_user.id)
        .order_by(ActivityLog.timestamp.desc())
        .limit(1000)
        .all()
    )
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["action", "ip_address", "timestamp_utc"])
    for log in logs:
        writer.writerow(
            [
                log.action or "",
                log.ip_address or "",
                log.timestamp.isoformat() if log.timestamp else "",
            ]
        )
    resp = make_response(buf.getvalue())
    resp.headers["Content-Type"] = "text/csv; charset=utf-8"
    resp.headers["Content-Disposition"] = "attachment; filename=cybersuite-activity.csv"
    return resp


@bp.route('/security')
def security():
    return render_template('security.html')


@bp.route('/security-checklist')
@login_required
def security_checklist():
    return render_template('security_checklist.html')


@bp.route('/privacy-map')
@login_required
def privacy_map():
    return render_template('privacy_map.html')


@bp.route('/health')
def health():
    """Lightweight health check for ops / uptime monitors."""
    return jsonify(
        {
            "status": "ok",
            "service": "cybersuite",
            "version": "1.1",
        }
    )


@bp.route('/api/visitor-stats')
def visitor_stats():
    """
    Footer live stats — async so page HTML never waits on COUNT(DISTINCT).
    Cached ~5 minutes in-process.
    """
    from app.extensions import cache_get_visitor, cache_set_visitor
    from sqlalchemy import func, distinct

    cached = cache_get_visitor()
    if cached is not None:
        resp = jsonify(cached)
        resp.headers["Cache-Control"] = "public, max-age=60"
        return resp

    try:
        now_utc = datetime.utcnow()
        now_ist = now_utc + timedelta(hours=5, minutes=30)
        start_of_today_ist = now_ist.replace(hour=0, minute=0, second=0, microsecond=0)
        start_of_today_utc = start_of_today_ist - timedelta(hours=5, minutes=30)
        total_visits = db.session.query(func.count(distinct(SiteVisit.ip_address))).scalar() or 0
        today_visits = (
            SiteVisit.query.filter(SiteVisit.timestamp >= start_of_today_utc).count() or 0
        )
        data = {"visitor_total": int(total_visits), "visitor_today": int(today_visits)}
        cache_set_visitor(data)
        resp = jsonify(data)
        resp.headers["Cache-Control"] = "public, max-age=60"
        return resp
    except Exception as e:
        return jsonify({"visitor_total": 0, "visitor_today": 0, "error": str(e)}), 200


@bp.route('/about')
def about():
    return render_template('about.html')

@bp.route('/contact', methods=['GET', 'POST'])
def contact():
    if request.method == 'POST':
        name = request.form.get('name')
        email = request.form.get('email')
        msg = request.form.get('message')

        new_msg = ContactMessage(name=name, email=email, message=msg)
        db.session.add(new_msg)
        db.session.commit()
        flash('Message sent! We will get back to you soon.', 'success')
        return redirect(url_for('main.contact'))

    return render_template('contact.html')

@bp.route('/subscribe', methods=['POST'])
def subscribe():
    email = request.form.get('email')
    if email:
        exists = Newsletter.query.filter_by(email=email).first()
        if not exists:
            sub = Newsletter(email=email)
            db.session.add(sub)
            db.session.commit()
            flash('Subscribed successfully!', 'success')
        else:
            flash('You are already subscribed.', 'info')
    return redirect(request.referrer or url_for('main.dashboard'))

# --- [THE FIX] ADD THESE TWO ROUTES ---
@bp.route('/privacy')
def privacy_policy():
    return render_template('privacy.html')

@bp.route('/terms')
def terms_of_service():
    return render_template('terms.html')

@bp.route('/faq')
def faq():
    return render_template('faq.html')

@bp.route('/api/toggle-favorite', methods=['POST'])
@login_required
def toggle_favorite():
    data = request.json or {}
    endpoint = data.get('endpoint')
    name = data.get('name')

    existing = Favorite.query.filter_by(user_id=current_user.id, tool_endpoint=endpoint).first()

    if existing:
        db.session.delete(existing)
        action = "removed"
    else:
        new_fav = Favorite(user_id=current_user.id, tool_endpoint=endpoint, tool_name=name)
        db.session.add(new_fav)
        action = "added"

    db.session.commit()
    from app.extensions import cache_bust_favorites
    cache_bust_favorites(current_user.id)
    return jsonify({'status': 'success', 'action': action})

# Favorites are injected once in app/__init__.py (cached). Do not duplicate here.