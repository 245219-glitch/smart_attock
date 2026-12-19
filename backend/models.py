# models.py - database tables (SQLite through SQLAlchemy)
from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def utcnow():
    """UTC without tzinfo, the format SQLite stores."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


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
    minutes = db.Column(db.Integer, nullable=False)
    km = db.Column(db.Float, nullable=False)


class Interest(db.Model):
    __tablename__ = "interests"
    name = db.Column(db.String(40), primary_key=True)


class User(db.Model):
    """A person with an account. Only a password HASH is stored, never the password.
    It is "" for people who only use Google sign-in."""
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    google_sub = db.Column(db.String(64), nullable=True, unique=True)     # Google's permanent id for this person
    is_admin = db.Column(db.Boolean, nullable=False, default=False)       # may edit places (see make_admin.py)
    token_version = db.Column(db.Integer, nullable=False, default=0)      # raising it signs out every device
    created_at = db.Column(db.DateTime, default=utcnow)

    def to_dict(self):
        return {"id": self.id, "name": self.name, "email": self.email,
                "is_admin": bool(self.is_admin), "google": bool(self.google_sub)}


class Trip(db.Model):
    """A saved trip plan (the user can reopen it later)."""
    __tablename__ = "trips"
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(120), nullable=False)
    request_json = db.Column(db.Text, nullable=False)   # what the user asked
    plan_json = db.Column(db.Text, nullable=False)      # what A* returned
    created_at = db.Column(db.DateTime, default=utcnow)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)   # every new trip has an owner
    guest_key = db.Column(db.String(64), nullable=True, index=True)              # only in old databases, no longer used


class Feedback(db.Model):
    """Ratings of generated plans. This is the training data for the ML model later."""
    __tablename__ = "feedback"
    id = db.Column(db.Integer, primary_key=True)
    trip_id = db.Column(db.Integer, db.ForeignKey("trips.id"), nullable=True)
    rating = db.Column(db.Integer, nullable=False)       # 1..5
    comment = db.Column(db.Text, default="")
    request_json = db.Column(db.Text, nullable=False, default="{}")
    created_at = db.Column(db.DateTime, default=utcnow)