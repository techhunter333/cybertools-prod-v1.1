import re
from flask import Blueprint, render_template, redirect, url_for, flash, request, current_app
from werkzeug.security import generate_password_hash, check_password_hash
from flask_login import login_user, logout_user, login_required, current_user
from app.extensions import db, limiter
from app.models import User, ActivityLog
from flask_dance.contrib.google import google
import os
from flask_mail import Message
from app.extensions import mail
from itsdangerous import URLSafeTimedSerializer, SignatureExpired, BadSignature
from flask import session
from datetime import datetime, timedelta

bp = Blueprint('auth', __name__, url_prefix='/auth')


# --- Helper Functions ---
def generate_token(email):
    serializer = URLSafeTimedSerializer(current_app.config['SECRET_KEY'])
    return serializer.dumps(email, salt='email-confirm-salt')

def confirm_token(token, expiration=3600):
    serializer = URLSafeTimedSerializer(current_app.config['SECRET_KEY'])
    try:
        email = serializer.loads(token, salt='email-confirm-salt', max_age=expiration)
        return email
    except (SignatureExpired, BadSignature):
        return False

def send_verification_email(user_email):
    token = generate_token(user_email)
    confirm_url = url_for('auth.verify_email', token=token, _external=True)
    msg = Message('Confirm Your CyberSuite Account', recipients=[user_email])
    msg.body = f'Welcome! Please click the link to verify your email: {confirm_url}'
    try:
        mail.send(msg)
        return True
    except Exception as e:
        current_app.logger.warning("Email send failed: %s", e)
        return False


def safe_next_url(target):
    """Allow only same-site relative paths (blocks open redirects)."""
    if not target or not isinstance(target, str):
        return None
    target = target.strip()
    if not target.startswith("/") or target.startswith("//"):
        return None
    if "\\" in target or "\n" in target or "\r" in target:
        return None
    return target


def sanitize_oauth_username(raw, email=""):
    """Map Google display names to our username rules."""
    base = re.sub(r"[^a-zA-Z0-9_]", "", (raw or "").replace(" ", "_"))
    if len(base) < 3:
        local = (email or "user").split("@")[0]
        base = re.sub(r"[^a-zA-Z0-9_]", "", local) or "user"
    return base[:20]


# --- SECURITY CONSTANTS ---
EMAIL_REGEX = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
USERNAME_REGEX = r'^[a-zA-Z0-9_]{3,20}$' # Alphanumeric + underscore, 3-20 chars

def validate_password_strength(password):
    """
    Enforce Strong Passwords:
    - At least 12 characters
    - At least 1 Uppercase
    - At least 1 Lowercase
    - At least 1 Number
    - At least 1 Special Character
    """
    if not password or len(password) < 12:
        return "Password must be at least 12 characters long."
    if not re.search(r"[A-Z]", password):
        return "Password must contain at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return "Password must contain at least one lowercase letter."
    if not re.search(r"\d", password):
        return "Password must contain at least one number."
    if not re.search(r"[!@#$%^&*(),.?\":{}|<>]", password):
        return "Password must contain at least one special character."
    return None

def log_activity(user_id, action):
    log = ActivityLog(user_id=user_id, action=action, ip_address=request.remote_addr)
    db.session.add(log)
    db.session.commit()

@bp.route('/register', methods=['GET', 'POST'])
@limiter.limit("5 per minute") # Rate Limit: Prevent bot account creation
def register():
    if current_user.is_authenticated: return redirect(url_for('main.dashboard'))

    if request.method == 'POST':
        username = request.form.get('username', '').strip()
        email = request.form.get('email', '').strip().lower()
        password = request.form.get('password', '')

        # --- 1. STRICT VALIDATION ---
        if not username or not email or not password:
            flash('All fields are required.', 'error')
            return redirect(url_for('auth.register'))

        if not re.match(USERNAME_REGEX, username):
            flash('Username must be 3-20 characters, alphanumeric or underscore only.', 'error')
            return redirect(url_for('auth.register'))

        if not re.match(EMAIL_REGEX, email):
            flash('Invalid email address format.', 'error')
            return redirect(url_for('auth.register'))

        password_error = validate_password_strength(password)
        if password_error:
            flash(password_error, 'error')
            return redirect(url_for('auth.register'))

        # --- 2. CHECK DATABASE ---
        if User.query.filter((User.username==username) | (User.email==email)).first():
            flash('Username or Email already exists.', 'error')
            return redirect(url_for('auth.register'))


        new_user = User(
            username=username,
            email=email,
            password_hash=generate_password_hash(password, method='pbkdf2:sha256'),
            is_verified=False,
            auth_provider="local",
            password_set=True,
        )



        # --- 3. CREATE USER ---
        try:
            db.session.add(new_user)
            db.session.commit()

            # [FIX] If email fails, delete the user so they can try again.
            if send_verification_email(email):
                flash('A confirmation email has been sent. Please verify your account.', 'success')
                return redirect(url_for('auth.login'))
            else:
                db.session.delete(new_user) # Undo creation
                db.session.commit()
                flash('Network Error: Could not send email. Please try again.', 'error')
                return redirect(url_for('auth.register'))

        except Exception as e:
            db.session.rollback()
            print(f"CRITICAL REGISTRATION ERROR: {e}")
            flash('Error creating account.', 'error')
            return redirect(url_for('auth.register'))

    return render_template('auth/register.html')

@bp.route('/login', methods=['GET', 'POST'])
@limiter.limit("10 per minute") # Rate Limit: Brute force protection
def login():
    if current_user.is_authenticated: return redirect(url_for('main.dashboard'))

    if request.method == 'POST':
        email = request.form.get('email', '').strip().lower()
        password = request.form.get('password', '')

        # Validation
        if not email or not password:
            flash('Email and password are required.', 'error')
            return redirect(url_for('auth.login'))

        user = User.query.filter_by(email=email).first()

        # --- SECURE LOGIN CHECK ---
        # We use a generic error message to prevent User Enumeration
        if not user or not check_password_hash(user.password_hash, password):
            flash('Invalid email or password.', 'error')
            return redirect(url_for('auth.login'))

        if not user.is_verified:
            flash('Please verify your email address before logging in.', 'error')
            return redirect(url_for('auth.login'))

        if getattr(user, 'is_disabled', False):
            flash('This account has been disabled. Contact support if you believe this is a mistake.', 'error')
            return redirect(url_for('auth.login'))

        login_user(user, remember=True)
        session.permanent = True
        session.pop("auth_via", None)  # email/password login
        now_ist = datetime.utcnow() + timedelta(hours=5, minutes=30)
        session['login_date_ist'] = now_ist.strftime('%Y-%m-%d')
        log_activity(user.id, "User Logged In")
        next_url = safe_next_url(request.args.get("next") or request.form.get("next"))
        if next_url:
            return redirect(next_url)
        return redirect(url_for('main.dashboard'))

    return render_template('auth/login.html')

@bp.route('/logout')
@login_required
def logout():
    log_activity(current_user.id, "User Logged Out")
    logout_user()
    flash('You have been logged out.', 'success')
    return redirect(url_for('auth.login'))



# ... (at the bottom of app/routes/auth.py)
@bp.route('/profile', methods=['GET', 'POST'])
@login_required
def profile():
    if request.method == 'POST':
        # Get form data and strip whitespace
        new_username = request.form.get('username', '').strip()
        new_password = request.form.get('new_password', '')

        changes_made = False

        # --- 1. Username Update Logic ---
        if new_username and new_username != current_user.username:
            # [FIX] Enforce length check
            if len(new_username) < 3:
                flash('Username must be at least 3 characters long.', 'error')

            # [FIX] Enforce character check
            elif not re.match(USERNAME_REGEX, new_username):
                flash('Username must be 3-20 characters, alphanumeric or underscore only.', 'error')

            # Check uniqueness
            elif User.query.filter_by(username=new_username).first():
                flash('Username is already taken.', 'error')

            else:
                current_user.username = new_username
                flash('Username updated successfully.', 'success')
                changes_made = True

        # --- 2. Password Update Logic ---
        if new_password:
            # [FIX] Use the shared strong password validator function
            password_error = validate_password_strength(new_password)

            if password_error:
                flash(password_error, 'error')
            else:
                current_user.password_hash = generate_password_hash(new_password, method='pbkdf2:sha256')
                try:
                    current_user.password_set = True
                    if not getattr(current_user, "auth_provider", None):
                        current_user.auth_provider = "local"
                except Exception:
                    pass
                flash('Password updated successfully.', 'success')
                changes_made = True

        # Only commit to DB if valid changes were made
        if changes_made:
            db.session.commit()
            log_activity(current_user.id, "User updated profile")

        return redirect(url_for('auth.profile'))

    return render_template('auth/profile.html')


def _user_delete_auth_mode(user):
    """
    How the user must confirm deletion:
    - password: must enter current password
    - email: Google-only (no chosen password) — type account email
    - either: Google account that may have set a password later (or pre-migration)
    """
    provider = (getattr(user, "auth_provider", None) or "local").lower()
    via_google = provider == "google" or session.get("auth_via") == "google"
    password_set = bool(getattr(user, "password_set", True))
    if via_google and not password_set:
        return "email"
    if via_google and password_set:
        return "either"
    return "password"


def _purge_user_related(user_id):
    """Delete/null all rows referencing this user so FK constraints don't fail."""
    from app.models import (
        Favorite,
        ActivityLog,
        PasswordVaultEntry,
        ShortUrl,
        AdminAuditLog,
        SiteAnnouncement,
    )

    Favorite.query.filter_by(user_id=user_id).delete(synchronize_session=False)
    ActivityLog.query.filter_by(user_id=user_id).delete(synchronize_session=False)
    try:
        PasswordVaultEntry.query.filter_by(user_id=user_id).delete(synchronize_session=False)
    except Exception:
        pass
    try:
        ShortUrl.query.filter_by(user_id=user_id).delete(synchronize_session=False)
    except Exception:
        pass
    try:
        AdminAuditLog.query.filter_by(admin_id=user_id).delete(synchronize_session=False)
    except Exception:
        pass
    try:
        SiteAnnouncement.query.filter_by(updated_by=user_id).update(
            {SiteAnnouncement.updated_by: None}, synchronize_session=False
        )
    except Exception:
        pass


@bp.route('/delete-account', methods=['GET', 'POST'])
@login_required
@limiter.limit("5 per hour")
def delete_account():
    """Permanently delete the signed-in user and related account data."""
    # Ensure new columns exist (password_set / auth_provider)
    try:
        from app.routes.admin import ensure_admin_schema
        ensure_admin_schema()
    except Exception:
        pass

    auth_mode = _user_delete_auth_mode(current_user)

    if request.method == 'GET':
        return render_template(
            'auth/delete_account.html',
            auth_mode=auth_mode,
            account_email=current_user.email,
            auth_provider=getattr(current_user, "auth_provider", "local") or "local",
        )

    confirm = (request.form.get('confirm_text') or '').strip()
    password = request.form.get('password') or ''
    confirm_email = (request.form.get('confirm_email') or '').strip().lower()
    understand = request.form.get('understand') == 'on'

    if confirm != 'DELETE':
        flash('Type DELETE exactly to confirm account deletion.', 'error')
        return redirect(url_for('auth.delete_account'))

    if not understand:
        flash('Please confirm that you understand this cannot be undone.', 'error')
        return redirect(url_for('auth.delete_account'))

    email_ok = confirm_email == (current_user.email or "").lower()
    pass_ok = bool(password) and check_password_hash(current_user.password_hash, password)

    if auth_mode == "password":
        if not pass_ok:
            flash('Incorrect password. Account was not deleted.', 'error')
            return redirect(url_for('auth.delete_account'))
    elif auth_mode == "email":
        if not email_ok:
            flash('Email does not match your account. Account was not deleted.', 'error')
            return redirect(url_for('auth.delete_account'))
    else:
        # either — Google users (incl. pre-migration): password OR matching email
        if not pass_ok and not email_ok:
            flash(
                'Confirm with your current password, or type your account email exactly. Account was not deleted.',
                'error',
            )
            return redirect(url_for('auth.delete_account'))

    if current_user.is_admin:
        # Prevent accidental lockout of the sole admin
        admin_count = User.query.filter_by(is_admin=True).count()
        if admin_count <= 1:
            flash('Cannot delete the only admin account. Create another admin first.', 'error')
            return redirect(url_for('auth.profile'))

    user_id = current_user.id
    username = current_user.username

    try:
        _purge_user_related(user_id)
        user = User.query.get(user_id)
        if user:
            db.session.delete(user)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        current_app.logger.exception("Account delete error: %s", e)
        flash(
            'Could not delete account (related data still linked). Please try again or contact support.',
            'error',
        )
        return redirect(url_for('auth.delete_account'))

    logout_user()
    session.clear()
    flash(f'Account “{username}” has been permanently deleted.', 'success')
    return redirect(url_for('auth.login'))


@bp.route('/google/authorized')
def google_authorized():
    if not google.authorized:
        flash("You denied the request to sign in.", 'error')
        return redirect(url_for("auth.login"))

    resp = google.get("/oauth2/v2/userinfo")
    if not resp.ok:
        flash("Failed to fetch user info from Google.", 'error')
        return redirect(url_for("auth.login"))

    info = resp.json()
    email = (info.get("email") or "").strip().lower()
    if not email or not re.match(EMAIL_REGEX, email):
        flash("Google account did not provide a valid email.", "error")
        return redirect(url_for("auth.login"))

    # 1. Check if user exists by EMAIL
    user = User.query.filter_by(email=email).first()

    if not user:
        # 2. Username must match USERNAME_REGEX and be unique
        base = sanitize_oauth_username(info.get("name") or "", email)
        username = base
        counter = 1
        while User.query.filter_by(username=username).first():
            suffix = str(counter)
            username = (base[: max(1, 20 - len(suffix))] + suffix)[:20]
            counter += 1

        # 3. Create new user (random password — user never chose one)
        user = User(
            email=email,
            username=username,
            is_verified=True,  # Google users are trusted
            password_hash=generate_password_hash(os.urandom(24).hex()),
            auth_provider="google",
            password_set=False,
        )
        db.session.add(user)
        db.session.commit()
        log_activity(user.id, "User Registered via Google")
    else:
        # Existing account signing in with Google — mark provider if missing
        try:
            if not getattr(user, "auth_provider", None):
                user.auth_provider = "google"
                db.session.commit()
        except Exception:
            db.session.rollback()

    if getattr(user, "is_disabled", False):
        flash("This account has been disabled. Contact support if you believe this is a mistake.", "error")
        return redirect(url_for("auth.login"))

    login_user(user, remember=True)
    session.permanent = True
    session["auth_via"] = "google"
    log_activity(user.id, "User Logged In via Google")
    now_ist = datetime.utcnow() + timedelta(hours=5, minutes=30)
    session['login_date_ist'] = now_ist.strftime('%Y-%m-%d')
    return redirect(url_for("main.dashboard"))




# --- PASSWORD RESET LOGIC ---

@bp.route('/forgot-password', methods=['GET', 'POST'])
@limiter.limit("5 per minute")
def forgot_password():
    if request.method == 'POST':
        email = (request.form.get('email') or '').strip().lower()
        user = User.query.filter_by(email=email).first() if email else None

        if user:
            # Generate a secure token valid for 15 minutes
            s = URLSafeTimedSerializer(current_app.config['SECRET_KEY'])
            token = s.dumps(email, salt='recover-key')

            # Create Link
            link = url_for('auth.reset_password', token=token, _external=True)

            # Send Email (generic success always — avoid account enumeration + error leaks)
            msg = Message('Password Reset Request', sender=current_app.config.get('MAIL_DEFAULT_SENDER') or 'noreply@cybersuite.com', recipients=[email])
            msg.body = f'Click the link to reset your password (valid 15 minutes): {link}'
            try:
                mail.send(msg)
            except Exception as e:
                current_app.logger.warning("Password reset email failed: %s", e)

        flash('If that email exists, a reset link has been sent.', 'success')
        return redirect(url_for('auth.login'))

    return render_template('auth/forgot_password.html')


@bp.route('/reset-password/<token>', methods=['GET', 'POST'])
@limiter.limit("10 per minute")
def reset_password(token):
    s = URLSafeTimedSerializer(current_app.config['SECRET_KEY'])
    try:
        # Verify token (expires in 900 seconds = 15 mins)
        email = s.loads(token, salt='recover-key', max_age=900)
    except SignatureExpired:
        flash('The reset link has expired.', 'error')
        return redirect(url_for('auth.forgot_password'))
    except Exception:
        flash('Invalid token.', 'error')
        return redirect(url_for('auth.forgot_password'))

    if request.method == 'POST':
        password = request.form.get('password') or ''
        password_error = validate_password_strength(password)
        if password_error:
            flash(password_error, 'error')
            return render_template('auth/reset_password.html', token=token)

        user = User.query.filter_by(email=email).first()
        if user:
            if getattr(user, 'is_disabled', False):
                flash('This account has been disabled.', 'error')
                return redirect(url_for('auth.login'))
            user.password_hash = generate_password_hash(password, method='pbkdf2:sha256')
            db.session.commit()
            flash('Your password has been updated! Please log in.', 'success')
            return redirect(url_for('auth.login'))

        flash('Unable to reset password for this account.', 'error')
        return redirect(url_for('auth.login'))

    return render_template('auth/reset_password.html', token=token)




@bp.route('/verify/<token>')
def verify_email(token):
    email = confirm_token(token)
    if not email:
        flash('The confirmation link is invalid or has expired.', 'error')
        return redirect(url_for('auth.login'))

    user = User.query.filter_by(email=email).first_or_404()

    if user.is_verified:
        flash('Account already verified. Please login.', 'success')
    else:
        user.is_verified = True
        db.session.add(user)
        db.session.commit()
        flash('You have confirmed your account. Thanks!', 'success')

    return redirect(url_for('auth.login'))


@bp.route('/resend-confirmation', methods=['GET', 'POST'])
@limiter.limit("5 per minute")
def resend_confirmation():
    if request.method == 'POST':
        email = (request.form.get('email') or '').strip().lower()
        user = User.query.filter_by(email=email).first() if email else None

        if user and not user.is_verified:
            if send_verification_email(user.email):
                flash('A new confirmation link has been sent.', 'success')
            else:
                flash('Network Error: Could not send email.', 'error')
            return redirect(url_for('auth.login'))

        # Security: Don't reveal if user exists
        flash('If the account exists and is unverified, a link was sent.', 'success')
        return redirect(url_for('auth.login'))

    return render_template('auth/resend_confirmation.html')