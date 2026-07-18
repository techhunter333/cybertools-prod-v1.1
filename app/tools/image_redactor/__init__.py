from flask import Blueprint

bp = Blueprint('image_redactor', 
               __name__, 
               url_prefix='/redactor', 
               template_folder='templates')

from . import routes