"""planner_routes.py - setup data and trip planning."""
from flask import Blueprint, jsonify

from ..ai.scoring import SCORERS, model_info
from ..models import Place, Road
from .helpers import body_json, error, get_planner, plan_from_request

bp = Blueprint("planner", __name__, url_prefix="/api")


@bp.get("/health")
def health():
    return jsonify({"ok": True, "places": Place.query.count(), "roads": Road.query.count()})


@bp.get("/setup")
def setup():
    data = get_planner().get_setup()
    data["scorers"] = SCORERS
    data["model"] = model_info()
    return jsonify(data)


@bp.post("/plan")
def plan():
    try:
        result = plan_from_request(body_json())
    except ValueError as e:
        return error(str(e))
    return jsonify({"ok": True, "plan": result})
