from flask import Blueprint
bp = Blueprint('pwned_check', __name__, template_folder='templates', url_prefix='/pwned-check')
from . import routes  # noqa: E402,F401
