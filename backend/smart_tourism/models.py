"""models.py - database tables (SQLite by default, any SQLAlchemy URL works)."""
from datetime import datetime, timezone

from .extensions import db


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


class User(db.Model):
    """A signed-up account. role decides what it may do (see auth.PERMISSIONS)."""
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(254), nullable=False, unique=True, index=True)   # stored lower-case
    name = db.Column(db.String(60), nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)                  # "" = Google-only account
    google_sub = db.Column(db.String(64), nullable=True, unique=True, index=True)  # Google account id
    avatar_url = db.Column(db.String(500), nullable=False, default="")
    role = db.Column(db.String(20), nullable=False, default="traveler")        # traveler | guide | admin
    guide_status = db.Column(db.String(20), nullable=False, default="none")    # none | pending | approved | rejected
    guide_note = db.Column(db.String(300), nullable=False, default="")         # why they want to be a guide
    home_start = db.Column(db.String(80), nullable=False, default="")          # preferred starting point
    active = db.Column(db.Boolean, nullable=False, default=True)
    session_version = db.Column(db.Integer, nullable=False, default=1)         # bump = sign out everywhere
    created_at = db.Column(db.DateTime, default=utcnow)
    last_login_at = db.Column(db.DateTime, nullable=True)

    def to_dict(self, private=False):
        d = {"id": self.id, "name": self.name, "role": self.role, "guide_status": self.guide_status,
             "avatar_url": self.avatar_url or "",
             "created_at": self.created_at.isoformat() + "Z" if self.created_at else None}
        if private:
            d.update({"email": self.email, "home_start": self.home_start, "active": self.active,
                      "has_password": bool(self.password_hash), "google_linked": bool(self.google_sub),
                      "guide_note": self.guide_note,
                      "last_login_at": self.last_login_at.isoformat() + "Z" if self.last_login_at else None})
        return d


class PlaceEdit(db.Model):
    """Audit trail: who changed which place, and what changed."""
    __tablename__ = "place_edits"
    id = db.Column(db.Integer, primary_key=True)
    place = db.Column(db.String(80), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    changes_json = db.Column(db.Text, nullable=False, default="{}")
    created_at = db.Column(db.DateTime, default=utcnow)


class Trip(db.Model):
    """A saved trip plan. Belongs to an account (user_id) or, for guests, to the
    anonymous id kept in the visitor's browser (owner)."""
    __tablename__ = "trips"
    id = db.Column(db.Integer, primary_key=True)
    owner = db.Column(db.String(64), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, index=True)
    title = db.Column(db.String(120), nullable=False)
    request_json = db.Column(db.Text, nullable=False)   # what the user asked
    plan_json = db.Column(db.Text, nullable=False)      # what the planner returned
    created_at = db.Column(db.DateTime, default=utcnow)


class Feedback(db.Model):
    """Ratings of generated plans - real training data for the ML model later."""
    __tablename__ = "feedback"
    id = db.Column(db.Integer, primary_key=True)
    trip_id = db.Column(db.Integer, db.ForeignKey("trips.id"), nullable=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    rating = db.Column(db.Integer, nullable=False)       # 1..5
    comment = db.Column(db.Text, default="")
    request_json = db.Column(db.Text, nullable=False, default="{}")   # request + stops that were rated
    created_at = db.Column(db.DateTime, default=utcnow)
