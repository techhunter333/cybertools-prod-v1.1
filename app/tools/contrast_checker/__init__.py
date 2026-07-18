from flask import Blueprint
bp = Blueprint('contrast_checker', __name__, template_folder='templates', url_prefix='/contrast-checker')
from . import routes  # noqa: E402,F401
