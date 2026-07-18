from flask import Blueprint

bp = Blueprint(
    "regex_tester",
    __name__,
    template_folder="templates",
    url_prefix="/regex-tester",
)

from . import routes  # noqa: E402,F401
