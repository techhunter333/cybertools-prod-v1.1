from flask import Blueprint
bp = Blueprint('base64_file', __name__, template_folder='templates', url_prefix='/base64-file')
from . import routes  # noqa: E402,F401
