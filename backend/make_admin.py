# make_admin.py - lets an existing account edit places.
# Run:  python make_admin.py you@example.com            (add --remove to take it away)
# It is a command and not an email list, because sign-up does not prove who owns an email address.
import sys

from app import app
from models import User, db

if __name__ == "__main__":
    emails = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(emails) != 1:
        sys.exit("Usage: python make_admin.py you@example.com [--remove]")
    with app.app_context():
        user = User.query.filter_by(email=emails[0].strip().lower()).first()
        if not user:
            sys.exit("No account with that email. Create it on the website first.")
        user.is_admin = "--remove" not in sys.argv
        db.session.commit()
        print(user.email, "is now an admin." if user.is_admin else "is no longer an admin.")
