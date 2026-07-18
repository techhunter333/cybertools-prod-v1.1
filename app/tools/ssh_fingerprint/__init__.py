from flask import Blueprint
bp = Blueprint('ssh_fingerprint', __name__, template_folder='templates', url_prefix='/ssh-fingerprint')
from . import routes  # noqa: E402,F401
