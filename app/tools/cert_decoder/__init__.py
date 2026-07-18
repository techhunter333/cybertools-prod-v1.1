from flask import Blueprint

bp = Blueprint(
    "cert_decoder",
    __name__,
    template_folder="templates",
    url_prefix="/cert-decoder",
)

from . import routes  # noqa: E402,F401
