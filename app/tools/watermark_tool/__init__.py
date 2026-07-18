from flask import Blueprint

bp = Blueprint('watermark_tool', 
               __name__, 
               url_prefix='/watermark', 
               template_folder='templates')

from . import routes