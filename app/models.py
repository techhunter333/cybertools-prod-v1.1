from flask_login import UserMixin
from .extensions import db
from datetime import datetime

class User(UserMixin, db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    is_verified = db.Column(db.Boolean, default=False)
    is_admin = db.Column(db.Boolean, default=False)
    is_disabled = db.Column(db.Boolean, default=False)
    # local = email/password; google = OAuth (may still set a password later)
    auth_provider = db.Column(db.String(20), default="local")
    # False when account was created via Google with a random unusable password
    password_set = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    logs = db.relationship('ActivityLog', backref='user', lazy=True)

    @property
    def is_active(self):
        """Flask-Login: disabled accounts cannot stay authenticated."""
        return not bool(self.is_disabled)

    @property
    def requires_password_for_delete(self):
        """Google-only accounts without a user-chosen password confirm via email instead."""
        if getattr(self, "password_set", True):
            return True
        return False

class ActivityLog(db.Model):
    __tablename__ = 'activity_logs'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    action = db.Column(db.String(255), nullable=False)
    ip_address = db.Column(db.String(45))
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    
    
# ... existing imports ...

class Favorite(db.Model):
    __tablename__ = 'favorites'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    tool_endpoint = db.Column(db.String(100), nullable=False)
    tool_name = db.Column(db.String(100), nullable=False)
    
    # Optional: Relationship back to User
    user = db.relationship('User', backref='favorites')
    
    
# ... existing models ...

class SiteVisit(db.Model):
    __tablename__ = 'site_visits'
    id = db.Column(db.Integer, primary_key=True)
    ip_address = db.Column(db.String(45))
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)

class ContactMessage(db.Model):
    __tablename__ = 'contact_messages'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100))
    email = db.Column(db.String(120))
    message = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    is_read = db.Column(db.Boolean, default=False)

class Newsletter(db.Model):
    __tablename__ = 'newsletter_subscribers'
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True)
    subscribed_at = db.Column(db.DateTime, default=datetime.utcnow)


class ShortUrl(db.Model):
    """URL shortener mappings (local SQLite / MySQL)."""
    __tablename__ = "short_urls"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    short_code = db.Column(db.String(16), unique=True, nullable=False, index=True)
    long_url = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class PasswordVaultEntry(db.Model):
    """Client-side encrypted vault rows (server stores ciphertext only)."""
    __tablename__ = "password_vault"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    site_name = db.Column(db.String(255), nullable=False)
    username = db.Column(db.String(255), nullable=True)
    encrypted_password = db.Column(db.Text, nullable=False)
    iv = db.Column(db.String(64), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class Paste(db.Model):
    """Encrypted pastebin payloads."""
    __tablename__ = "pastes"
    id = db.Column(db.String(36), primary_key=True)
    encrypted_content = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    expires_at = db.Column(db.DateTime, nullable=True)
    allowed_email = db.Column(db.String(255), nullable=True)


class EncryptedFile(db.Model):
    """Secure file-share metadata (ciphertext on disk)."""
    __tablename__ = "encrypted_files"
    id = db.Column(db.String(36), primary_key=True)
    filename = db.Column(db.String(255), nullable=False)
    filepath = db.Column(db.String(500), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    expires_at = db.Column(db.DateTime, nullable=True)
    password_hash = db.Column(db.String(255), nullable=True)
    allowed_email = db.Column(db.String(255), nullable=True)


class SiteAnnouncement(db.Model):
    """Single-row style site banner managed from admin."""
    __tablename__ = "site_announcements"
    id = db.Column(db.Integer, primary_key=True)
    message = db.Column(db.String(500), nullable=False, default="")
    is_active = db.Column(db.Boolean, default=False)
    level = db.Column(db.String(20), default="info")  # info | warn | danger
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    updated_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)


class AdminAuditLog(db.Model):
    """Who did what in the admin panel."""
    __tablename__ = "admin_audit_logs"
    id = db.Column(db.Integer, primary_key=True)
    admin_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    action = db.Column(db.String(255), nullable=False)
    target = db.Column(db.String(255), nullable=True)
    details = db.Column(db.Text, nullable=True)
    ip_address = db.Column(db.String(45), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, index=True)