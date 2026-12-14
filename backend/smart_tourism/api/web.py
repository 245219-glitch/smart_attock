"""web.py - serves the built React app (every non-API path returns index.html)."""
import os

from flask import Blueprint, current_app, jsonify, send_from_directory

from .helpers import error

bp = Blueprint("web", __name__)


@bp.get("/", defaults={"path": ""})
@bp.get("/<path:path>")
def frontend(path):
    if path.startswith("api/"):
        return error("Not found", 404)
    dist = os.path.abspath(current_app.config["FRONTEND_DIST"])
    if not os.path.isdir(dist):
        return jsonify({"message": "Smart Tourism API is running. Build the frontend "
                                   "(cd frontend && npm run build) or start it with npm run dev."})
    full = os.path.abspath(os.path.join(dist, path))
    if path and full.startswith(dist + os.sep) and os.path.isfile(full):
        return send_from_directory(dist, path)
    return send_from_directory(dist, "index.html")
