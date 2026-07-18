from flask import Blueprint

bp = Blueprint(
    "secret_note",
    __name__,
    template_folder="templates",
    url_prefix="/secret-note",
)

from . import routes  # noqa: E402,F401
