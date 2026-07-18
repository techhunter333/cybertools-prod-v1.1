from flask import Blueprint

bp = Blueprint(
    "text_diff",
    __name__,
    template_folder="templates",
    url_prefix="/text-diff",
)

from . import routes  # noqa: E402,F401
