from flask import Blueprint
bp = Blueprint('json_formatter', __name__, template_folder='templates', url_prefix='/json-formatter')
from . import routes  # noqa: E402,F401
