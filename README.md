# Smart Attock (React + Flask + SQLite)

![React](https://img.shields.io/badge/React-18-61dafb) ![Flask](https://img.shields.io/badge/Flask-3-black) ![SQLite](https://img.shields.io/badge/SQLite-db-003B57)

A* day-trip planner for Attock. React (Vite) frontend, Flask API, SQLite database.

## Run (development, 2 terminals)
```
# terminal 1 - backend (http://127.0.0.1:5000)
cd backend
pip install -r requirements.txt
python app.py

# terminal 2 - frontend (http://localhost:5173)
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. The database `backend/smart_attock.db` is created and seeded
from `backend/data/places.json` automatically on first run.

## Run as one server
```
cd frontend && npm install && npm run build
cd ../backend && python app.py      # serves the built React app + API on :5000
```

## Structure
- `backend/app.py` API: `/api/setup`, `/api/plan`, `/api/trips` (GET/POST/DELETE), `/api/feedback`, `/api/places`
- `backend/models.py` tables: nodes, places, roads, interests, trips, feedback
- `backend/planner.py` A* (Lab 8 style) + opening-hours check, built from the database
- `backend/scoring.py` **the hook for the future model** - replace `score_place()`
- `backend/run_demo.py` console A* trace
- `frontend/src/components/` Navbar, Hero, PlannerForm, MapView, Results, SavedTrips, HowItWorks

## For the model later
Every star rating is stored in the `feedback` table together with the request that produced
the plan (`GET /api/feedback`). That is your training data; plug the trained model into `scoring.py`.

## Requirements
- Python 3.10+ and pip
- Node.js 18+ and npm
- Internet connection (map tiles, Leaflet, Google Fonts)

## Publishing
See `PUSH_TO_GITHUB.md`.

## License
MIT
