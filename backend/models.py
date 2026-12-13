# models.py - database tables (SQLite by default, any SQLAlchemy URL works)
from datetime import datetime, timezone

from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Meta(db.Model):
    """Key/value settings, e.g. which version of data/places.json is loaded."""
    __tablename__ = "meta"
    key = db.Column(db.String(40), primary_key=True)
    value = db.Column(db.String(200), nullable=False)


class Node(db.Model):
    """Every point on the map: starting points, places and road junctions."""
    __tablename__ = "nodes"
    name = db.Column(db.String(80), primary_key=True)
    lat = db.Column(db.Float, nullable=False)
    lng = db.Column(db.Float, nullable=False)
    kind = db.Column(db.String(20), nullable=False)  # start | place | junction


class Place(db.Model):
    """Attractions with opening hours and tags."""
    __tablename__ = "places"
    name = db.Column(db.String(80), db.ForeignKey("nodes.name"), primary_key=True)
    open = db.Column(db.String(5), nullable=False)      # "09:00"
    close = db.Column(db.String(5), nullable=False)
    visit_minutes = db.Column(db.Integer, nullable=False)
    tags = db.Column(db.String(200), nullable=False, default="")  # comma separated
    description = db.Column(db.Text, nullable=False, default="")

    def to_dict(self):
        return {"name": self.name, "open": self.open, "close": self.close,
                "visit_minutes": self.visit_minutes,
                "tags": [t for t in self.tags.split(",") if t],
                "description": self.description}


class Road(db.Model):
    __tablename__ = "roads"
    id = db.Column(db.Integer, primary_key=True)
    a = db.Column(db.String(80), db.ForeignKey("nodes.name"), nullable=False)
    b = db.Column(db.String(80), db.ForeignKey("nodes.name"), nullable=False)
    kind = db.Column(db.String(20), nullable=False, default="local")
    minutes = db.Column(db.Float, nullable=False)
    km = db.Column(db.Float, nullable=False)
    closed = db.Column(db.Boolean, nullable=False, default=False)   # closed by default (obstacle)
    reason = db.Column(db.String(120), nullable=False, default="")

    def to_dict(self):
        return {"id": self.id, "a": self.a, "b": self.b, "type": self.kind, "minutes": self.minutes,
                "km": self.km, "closed": self.closed, "reason": self.reason}


class Interest(db.Model):
    __tablename__ = "interests"
    name = db.Column(db.String(40), primary_key=True)


class Trip(db.Model):
    """A saved trip plan. owner = anonymous id kept in the visitor's browser."""
    __tablename__ = "trips"
    id = db.Column(db.Integer, primary_key=True)
    owner = db.Column(db.String(64), nullable=False, index=True)
    title = db.Column(db.String(120), nullable=False)
    request_json = db.Column(db.Text, nullable=False)   # what the user asked
    plan_json = db.Column(db.Text, nullable=False)      # what the planner returned
    created_at = db.Column(db.DateTime, default=utcnow)


class Feedback(db.Model):
    """Ratings of generated plans - real training data for the ML model later."""
    __tablename__ = "feedback"
    id = db.Column(db.Integer, primary_key=True)
    trip_id = db.Column(db.Integer, db.ForeignKey("trips.id"), nullable=True)
    rating = db.Column(db.Integer, nullable=False)       # 1..5
    comment = db.Column(db.Text, default="")
    request_json = db.Column(db.Text, nullable=False, default="{}")   # request + stops that were rated
    created_at = db.Column(db.DateTime, default=utcnow)
