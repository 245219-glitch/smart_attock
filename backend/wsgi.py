# wsgi.py - entry point for production servers, e.g.
#   gunicorn --preload -w 2 --threads 4 -b 0.0.0.0:8000 wsgi:app
from app import create_app

app = create_app()
