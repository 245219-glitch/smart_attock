"""wsgi.py - production entry point.

    gunicorn --preload --workers 2 --threads 4 --bind 0.0.0.0:8000 wsgi:app
"""
from smart_tourism import create_app

app = create_app()
