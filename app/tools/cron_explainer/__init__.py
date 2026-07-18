from flask import Blueprint
bp = Blueprint('cron_explainer', __name__, template_folder='templates', url_prefix='/cron-explainer')
from . import routes  # noqa: E402,F401
