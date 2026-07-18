from flask import Blueprint

bp = Blueprint('password_manager', __name__, url_prefix='/vault', template_folder='templates')

from . import routes