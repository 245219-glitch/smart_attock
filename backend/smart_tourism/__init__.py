"""Smart Tourism - AI day-trip planner (Flask application package).

    smart_tourism/
      ai/        search, itinerary strategies, scoring, benchmarks (no Flask)
      api/       HTTP blueprints
      models.py  database tables          seed.py  loads data/places.json
      auth.py    accounts, sessions, roles and permissions
      config.py  environment settings     extensions.py  db object
"""
from flask import Flask
from flask_cors import CORS

from .api import register_api
from .auth import bootstrap_users, ensure_secret_key, migrate
from .config import Config
from .extensions import db
from .seed import seed


def create_app(overrides=None):
    app = Flask(__name__, static_folder=None)
    app.config.from_object(Config)
    if overrides:
        app.config.update(overrides)

    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}}, supports_credentials=True)
    db.init_app(app)
    with app.app_context():
        db.create_all()
        migrate()
        seed()
        ensure_secret_key(app)
        bootstrap_users(app)
        db.engine.dispose()          # no pooled connections shared across forked workers

    register_api(app)
    return app
