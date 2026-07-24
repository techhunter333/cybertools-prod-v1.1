from flask_sqlalchemy import SQLAlchemy
from flask_login import LoginManager
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_mail import Mail
from flask_socketio import SocketIO # [FIX] Add import
from flask_wtf.csrf import CSRFProtect

db = SQLAlchemy()
login_manager = LoginManager()
mail = Mail()
socketio = SocketIO() # [FIX] Initialize it
csrf = CSRFProtect()

# Rate limiter setup
limiter = Limiter(key_func=get_remote_address)