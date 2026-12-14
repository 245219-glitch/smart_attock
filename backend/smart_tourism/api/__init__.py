"""The HTTP API, one blueprint per area."""
from urllib.parse import urlsplit

from flask import request, session
from werkzeug.exceptions import HTTPException

from . import admin_routes, auth_routes, lab_routes, planner_routes, trip_routes, user_routes, web
from .helpers import error

UNSAFE = {"POST", "PUT", "PATCH", "DELETE"}


def register_api(app):
    for module in (planner_routes, lab_routes, trip_routes, admin_routes, auth_routes, user_routes, web):
        app.register_blueprint(module.bp)

    @app.before_request
    def cross_site_guard():
        """Sign-in uses a cookie, so a changing request that carries one must come from this
        site (or an allowed CORS origin). SameSite=Lax already blocks most of this; this is the backstop."""
        if request.method not in UNSAFE or not request.path.startswith("/api/") or "uid" not in session:
            return None
        origin = request.headers.get("Origin")
        if origin:
            same = urlsplit(origin).netloc == request.host
            if not same and origin not in app.config["CORS_ORIGINS"]:
                return error("Cross-site request blocked.", 403)
        elif request.mimetype != "application/json" and request.headers.get("X-Requested-With") != "fetch":
            return error("Cross-site request blocked.", 403)
        return None

    @app.after_request
    def security_headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")  # Google's button needs the origin
        resp.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        return resp

    @app.errorhandler(HTTPException)
    def http_error(e):
        if request.path.startswith("/api/"):
            return error(e.description or e.name, e.code)
        return e

    @app.errorhandler(Exception)
    def server_error(e):
        app.logger.exception("Unhandled error")
        return error("Something went wrong on the server.", 500)
