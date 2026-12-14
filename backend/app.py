"""app.py - development server.

    python app.py            -> http://127.0.0.1:5000   (FLASK_DEBUG=1 for the debugger)

The dev server creates three demo accounts (DEMO_USERS=1); set DEMO_USERS=0 to skip them.
"""
import os

from smart_tourism import create_app

if __name__ == "__main__":
    os.environ.setdefault("DEMO_USERS", "1")    # demo traveler / guide / admin accounts for local testing
    from smart_tourism.config import Config
    Config.DEMO_USERS = os.environ["DEMO_USERS"] == "1"
    create_app().run(debug=os.environ.get("FLASK_DEBUG") == "1", port=int(os.environ.get("PORT", 5000)))
