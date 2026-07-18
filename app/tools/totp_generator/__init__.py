from flask import Blueprint

bp = Blueprint(
    "totp_generator",
    __name__,
    template_folder="templates",
    url_prefix="/totp",
)

from . import routes  # noqa: E402,F401
