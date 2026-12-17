# Smart Attock

![React](https://img.shields.io/badge/React-18-61dafb) ![Flask](https://img.shields.io/badge/Flask-3-black) ![SQLite](https://img.shields.io/badge/SQLite-database-003B57) ![Tests](https://img.shields.io/badge/tests-93%20passing-2ea44f)

A day-trip planner for Attock and nearby places. You choose where you start, when you leave, how many hours you have and which places you want. Smart Attock finds the best order to visit them, checks every stop against its opening hours, gets you home in time, and lets you watch the search happen on a road map. English and Urdu, light and dark.

![Home page, light theme](docs/screenshots/home-light.png)
![Home page in Urdu, dark theme](docs/screenshots/home-urdu-dark.png)

**Course project:** Complex Computing Activity, Artificial Intelligence Lab, Fall 2026

| | |
|---|---|
| University | Air University, Kamra Campus |
| Department | Computer Science |
| Class | BSCS-F24B (VB) |
| Instructor | Mustajab Hussain |
| Student | Urooj Fatima, registration ID 245436 |
          | Tehreem Malik, registration ID 245219 |
| Repository | https://github.com/245219-glitch/smart_attock |

## What the AI does

| Part | Algorithm | Where |
|---|---|---|
| Route finding between two places | **A\*** search, f(n) = g(n) + h(n), written in the Lab 8 style (frontier of paths, visited list) | `backend/planner.py` |
| Algorithm comparison | **BFS, DFS, UCS, Greedy Best-First** and A* run on the same trip | `backend/planner.py`, `backend/benchmark.py` |
| Competing goals | Fastest route (minutes) or shortest route (km), each with its own admissible heuristic | `backend/planner.py` |
| Obstacles | Any road can be closed. The search must go around it, or report that no route exists | `backend/planner.py` |
| Visiting order | Branch and bound over every order of the chosen places, checked against opening hours, the time budget and the drive home. The best interest score wins. A test proves it gives the same answer as trying all orders | `backend/planner.py` |
| Plan rating | **Linear Regression, KNN, Decision Tree and ANN (MLP)** are compared; the best one on validation data predicts how much a visitor will like a plan | `backend/ml/` |

## Features

- **Two languages.** English and Urdu (right to left, Nastaliq), including place names, descriptions, times and error messages.
- **Light and dark theme**, or the same as the device.
- **Watch the search.** Every algorithm can be replayed step by step on the route map.
- **Sign in with Google** or with email and password. An account is optional.
- 4 starting points, 25 places, 44 map points and 75 roads in an SQLite database.
- Fastest or shortest route, one way or with the drive home included.
- Close roads by clicking them. A place with no open road is left out with a clear reason.
- Opening-hours check on arrival, with waiting time when a place has not opened yet.
- AI lab: five algorithms side by side, benchmark charts and the rating model's results.
- Save, reopen and delete trips. Trips are private to your account or your browser.
- Rate a plan from 1 to 5 stars. Ratings are stored for future model training.

## Setup

You need **Python 3.11+** and **Node.js 20.19+ or 22.12+**.

### 1. Backend (Flask API on port 5000)

```bash
cd backend
python -m venv .venv
# Windows:  .venv\Scripts\activate        Mac/Linux:  source .venv/bin/activate
pip install -r requirements.txt
pip install -r requirements-ml.txt       # only needed for the ML part
pip install -r requirements-dev.txt      # only needed to run the tests
python app.py
```

The database `backend/smart_attock.db` is created and filled from `backend/data/places.json` on first start.
If the data file gains new places or roads later, they are added automatically on the next start without deleting saved trips.

### 2. Frontend (React on port 5173)

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**.

**Photos.** The site shows freely licensed photos from Wikimedia Commons. Save them once so pages load fast and work offline (about a minute):

# one time only
```bash
cd frontend
npm install
npm run photos
```
# whenever run project
```bash
cd frontend
npm run dev
```

If some are skipped, Wikimedia is asking for a pause: run it again later. Without this step the browser loads them from Wikimedia directly. Photographers and licences are listed on the site's Photo credits page. **Keep that page**: the licences require it. To use your own photo, put it in `frontend/public/photos/` under the same file name and update `src/photos.js`.

### 3. Optional: train the rating model

```bash
cd backend
python -m ml.simulate_data --n 3000      # builds the simulated dataset
python -m ml.train                       # compares 4 models, saves the best one
```

Restart `python app.py`. A trained model is already included. If your scikit-learn version cannot read it, the app simply hides the estimate until you run these two commands.

### 4. Google sign-in (optional)

The button appears as soon as the backend has a Google client ID. It is free and takes about five minutes.

1. Open https://console.cloud.google.com, create a project, and fill in the OAuth consent screen (External).
2. Go to **Credentials > Create credentials > OAuth client ID** and choose **Web application**.
3. Under **Authorised JavaScript origins** add `http://localhost`, `http://localhost:5173` and `http://localhost:5000`. Add your real address when the site is online. No redirect address is needed.
4. Copy `backend/.env.example` to `backend/.env` and paste the ID: `GOOGLE_CLIENT_ID=1234-abc.apps.googleusercontent.com`
5. Restart `python app.py` and open the site as **localhost**, not 127.0.0.1.

While the consent screen is in "Testing", only the test users you list there can sign in. The app needs the client ID only. Never put the client **secret** in this project.

### 5. Admin account (optional)

Only admins can edit places. Create an account on the website, then run:

```bash
cd backend
python make_admin.py you@example.com
```

### Run as one server (optional)

```bash
cd frontend && npm run build
cd ../backend && python app.py           # serves the built app and the API on port 5000
```

## Usage and example

1. Pick **Attock City**, leave at **09:00**, **9 hours**, interests **History** and **Photography**.
2. Tick **Attock Fort, Attock Khurd, Kund Park, Taxila Museum** and press **Plan my day**.

Output (real run):

```
 1. Attock Fort    arrive 9:28 AM   leave 10:28 AM   drive 28 min (23 km)
 2. Attock Khurd   arrive 10:36 AM  leave 11:21 AM   drive  8 min (4 km)
 3. Kund Park      arrive 11:39 AM  leave 1:09 PM    drive 18 min (13 km)
 4. Taxila Museum  arrive 2:47 PM   leave 4:17 PM    drive 98 min (84 km)
    Attock City    arrive 5:20 PM                    drive 63 min (66 km)
24 visiting orders considered | model estimate 4.2 / 5
```

**Road closure example.** Close "Attock Bridge Jct - Attock Fort" and "Attock Fort - Attock Khurd", then plan Attock Fort and Kund Park:

```
Visited: Kund Park
Left out: Attock Fort - No road route exists from Attock City to Attock Fort.
```

**Algorithm comparison example** (Attock City to Hasan Abdal, fastest):

| Algorithm | Minutes | Km | Nodes expanded | Optimal |
|---|---|---|---|---|
| BFS | 46 | 42 | 13 | no |
| DFS | 280 | 251.1 | 21 | no |
| UCS | 35 | 46 | 13 | yes |
| GBFS | 35 | 46 | 3 | yes |
| A* | 35 | 46 | 5 | yes |

**Console demo** (A* trace, fastest vs shortest, closed road, unreachable goal):

```bash
cd backend
python run_demo.py
```

## Tests

```bash
cd backend
python -m pytest -v
```

93 tests cover A* correctness, the heuristic never overestimating for every pair of nodes (both objectives), every search strategy, unreachable goals, road closures, opening hours, the drive home, invalid input, the API, accounts and privacy, Google sign-in (with Google replaced by a stand-in), the benchmark checks and the ML pipeline (including that the scaler is fitted on training data only).

## Evaluation

### Search algorithms (`python benchmark.py`)

4,200 start/goal cases (all roads open, and 20 scenarios with 3 random closed roads), 21,000 searches, **0 invalid paths**, 196 cases with no path where all five algorithms agreed. All roads open, fastest route:

| Algorithm | Optimal | Avg extra cost vs optimal | Avg nodes expanded |
|---|---|---|---|
| BFS | 34.0% | 15.9% | 24.8 |
| DFS | 8.0% | 492.9% | 23.3 |
| UCS | 100% | 0% | 23.5 |
| GBFS | 40.0% | 11.3% | 5.0 |
| A* | 100% | 0% | 19.7 |

For the shortest route A* expands 14.6 nodes against 22.5 for UCS. Full tables and every run are in `backend/results/`, and the AI lab page reads the same files. Run times depend on the computer. On a map this small A* and UCS take about the same time, because computing the heuristic costs about as much as it saves.

### Rating model (`python -m ml.train`)

70% train / 15% validation / 15% test. Settings are chosen on validation data, and the test set is used once. Test error in stars (lower is better):

| Model | Test MAE | Test RMSE |
|---|---|---|
| Baseline (always the average) | 0.914 | 1.160 |
| **Linear Regression** (selected on validation) | 0.490 | 0.610 |
| KNN (k=25) | 0.472 | 0.612 |
| Decision Tree (depth 5) | 0.469 | 0.620 |
| ANN (MLP 32, 16) | 0.458 | 0.577 |

Linear Regression was chosen because it had the lowest error on the validation set. The ANN then did slightly better on the test set, but choosing it for that reason would be using the test set to pick a model, which makes the test score meaningless.

**Important:** the ratings used for training are **simulated** (`backend/ml/simulate_data.py`) because the app has no real ratings yet. The model learns the simulation rule, not real tourist taste. The numbers show that the pipeline works, not that the model predicts real visitors. Real star ratings collected through the app can replace the simulated data.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Server and database check |
| GET | `/api/setup` | Starts, places, roads, nodes and interests for the UI |
| POST | `/api/plan` | Plan a day (`start`, `depart`, `hours`, `interests`, `places`, `objective`, `closed_roads`, `round_trip`) |
| POST | `/api/compare` | Run all five algorithms for `start` and `goal`, with the steps for the replay |
| GET | `/api/results`, `/api/stats` | Benchmark and model results, rating totals |
| GET/POST | `/api/trips` | List and save your trips |
| GET/DELETE | `/api/trips/<id>` | Open or delete one of your trips |
| POST | `/api/feedback` | Rate a plan (reading the list is for admins) |
| GET/PUT | `/api/places`, `/api/places/<name>` | List places; editing is for admins |
| POST | `/api/auth/register`, `/login`, `/google`, `/logout-all` | Accounts |
| GET | `/api/auth/me`, `/api/auth/config` | Current user, public Google client ID |

Every error looks like `{"ok": false, "code": "bad_time", "error": "...", "params": {}}`. The website translates the `code`.

## Project structure

```
smart_attock/
├── backend/
│   ├── app.py                 Flask API
│   ├── planner.py             graph, A*, BFS/DFS/UCS/GBFS, objectives, closures, trip planner
│   ├── scoring.py             place score (rule-based)
│   ├── auth.py                passwords, tokens, Google sign-in
│   ├── make_admin.py          gives an account the right to edit places
│   ├── models.py, seed.py     database tables and data loading
│   ├── benchmark.py           algorithm evaluation
│   ├── run_demo.py            console demo
│   ├── data/places.json       places, opening hours, roads
│   ├── ml/                    features, simulated data, training, prediction
│   ├── results/               benchmark tables and CSV
│   ├── tests/                 pytest suite
│   └── requirements*.txt
├── frontend/src/              React (Vite) app
│   ├── i18n/                  English and Urdu text, Urdu place names
│   ├── components/            RoadStage (route map), Photo, PlaceCard, Replay, PlannerForm, Results, MapView, GoogleButton...
│   ├── pages/                 Home, Planner, Lab, Trips, Places, Login, Settings, Credits
│   ├── photos.js              place photos and their licences
│   ├── settings.jsx           language, theme and planner defaults
│   └── styles.css             both themes, left-to-right and right-to-left
└── docs/screenshots/
```

## Limitations

- The road graph is simplified: 75 roads between 44 map points, not a full road map. Route lines are straight segments between those points.
- Coordinates, road minutes, kilometres and opening hours are approximate sample data. Some places, such as Attock Fort and Tarbela Dam, have restricted public access. Confirm details before real travel.
- Opening hours are one daily range per place, with no weekly closing days.
- The plan search tries every visiting order, so it is limited to 8 places per trip (40,320 orders).
- The rating model is trained on simulated ratings (see above).
- The street map and Google sign-in need an internet connection. Everything else, including fonts and the route map, works offline (photos too, after `npm run photos`).
- The route map is drawn by hand for readability and is not to scale.
- New passwords are accepted without confirming the email address, and there is no password reset.

## Privacy and safety

- An account stores a name, an email and a salted password hash. Google accounts store Google's user ID and no password.
- Google sign-in tokens are checked on the server (signature, audience, expiry). If someone had registered your Gmail address with a password before you, signing in with Google removes that password and signs out their sessions.
- Trips belong to one account or one browser. Guests cannot see each other's trips.
- `.env`, the database and the secret key are git-ignored. Set `SECRET_KEY` yourself when the site goes online.
- `python app.py` starts Flask's development server. Use a production server such as waitress or gunicorn online, behind HTTPS.
- Routes are calculated by the project itself and are not sent to a routing service.

## Deliverables

- Report (PDF): `docs/` (added at submission)
- Slides (PPTX): `docs/` (added at submission)
- Live deployment: not deployed (optional)

## License

MIT, see `LICENSE`.
