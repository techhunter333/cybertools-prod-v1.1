from flask import Blueprint

bp = Blueprint(
    "uuid_generator",
    __name__,
    template_folder="templates",
    url_prefix="/uuid-generator",
)

from . import routes  # noqa: E402,F401
