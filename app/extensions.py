from flask_sqlalchemy import SQLAlchemy
from flask_login import LoginManager
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_mail import Mail
from flask_socketio import SocketIO # [FIX] Add import
from flask_wtf.csrf import CSRFProtect
import time

db = SQLAlchemy()
login_manager = LoginManager()
mail = Mail()
socketio = SocketIO() # [FIX] Initialize it
csrf = CSRFProtect()

# Rate limiter setup
limiter = Limiter(key_func=get_remote_address)

# --- Simple process-local caches (performance) ---
_visitor_stats_cache = {"t": 0.0, "data": None}
_announcement_cache = {"t": 0.0, "data": None}
_favorites_cache = {}  # user_id -> (time, favs)


# Longer TTLs = fewer heavy COUNT/DISTINCT queries under load
VISITOR_STATS_TTL = 300.0   # 5 minutes
ANNOUNCEMENT_TTL = 120.0    # 2 minutes
FAVORITES_TTL = 120.0       # 2 minutes


def cache_get_visitor(ttl=None):
    if ttl is None:
        ttl = VISITOR_STATS_TTL
    now = time.time()
    if _visitor_stats_cache["data"] is not None and now - _visitor_stats_cache["t"] < ttl:
        return _visitor_stats_cache["data"]
    return None


def cache_set_visitor(data):
    _visitor_stats_cache["data"] = data
    _visitor_stats_cache["t"] = time.time()


def cache_get_announcement(ttl=None):
    if ttl is None:
        ttl = ANNOUNCEMENT_TTL
    now = time.time()
    if now - _announcement_cache["t"] < ttl:
        return True, _announcement_cache["data"]  # hit (even if None)
    return False, None


def cache_set_announcement(data):
    _announcement_cache["data"] = data
    _announcement_cache["t"] = time.time()


def cache_get_favorites(user_id, ttl=None):
    if ttl is None:
        ttl = FAVORITES_TTL
    hit = _favorites_cache.get(user_id)
    if hit and time.time() - hit[0] < ttl:
        return hit[1]
    return None


def cache_set_favorites(user_id, favs):
    _favorites_cache[user_id] = (time.time(), favs)
    if len(_favorites_cache) > 500:
        for k, _ in sorted(_favorites_cache.items(), key=lambda x: x[1][0])[:200]:
            _favorites_cache.pop(k, None)


def cache_bust_favorites(user_id=None):
    if user_id is None:
        _favorites_cache.clear()
    else:
        _favorites_cache.pop(user_id, None)