# Smart Attock

![React](https://img.shields.io/badge/React-18-61dafb) ![Flask](https://img.shields.io/badge/Flask-3-black) ![SQLite](https://img.shields.io/badge/SQLite-database-003B57) ![Tests](https://img.shields.io/badge/tests-94%20passing-2ea44f)

A day-trip planner for Attock, Taxila, Islamabad and Rawalpindi, in English and Urdu. You choose where you start, when you leave, how many hours you have and which places you want. Smart Attock finds the best order to visit them, checks every stop against its opening hours, and draws the route on a map. You can also watch the search algorithms explore the road map step by step.

**Course project:** Complex Computing Activity, Artificial Intelligence Lab, Fall 2026

![Smart Attock home page](docs/screenshots/home-light.png)

## Course details

| Item | Detail |
|---|---|
| University | Air University, Kamra Campus |
| Department | Computer Science |
| Class | BSCS-F24B (VB) |
| Instructor | Mustajab Hussain |
| Repository | https://github.com/245219-glitch/smart_attock |

## Team

| # | Member | Registration ID |
|---|---|---|
| 1 | Tehreem Malik | 245219 |
| 2 | Urooj Fatima | 245436 |

## What the AI does

| Part | Algorithm | Where |
|---|---|---|
| Route finding between two places | **A\*** search, f(n) = g(n) + h(n), written in the Lab 8 style (frontier of paths, visited list) | `backend/planner.py` |
| Algorithm comparison | **BFS, DFS, UCS, Greedy Best-First** and A* run on the same trip | `backend/planner.py`, `backend/benchmark.py` |
| Competing goals | Fastest route (minutes) or shortest route (km), each with its own admissible heuristic | `backend/planner.py` |
| Obstacles | Any road can be closed. The search must go around it, or report that no route exists | `backend/planner.py` |
| Visiting order | Every order of the chosen places (up to 8) is simulated against opening hours and the time budget; the best interest score wins | `backend/planner.py` |
| Plan rating | **Linear Regression, KNN, Decision Tree and ANN (MLP)** are compared; the best one on validation data predicts how much a visitor will like a plan | `backend/ml/` |

No ready-made AI service is used. Search, planning and the rating model are written in this repository.

## Features

**Website**

- **Home:** a preview for visitors (6 places and the size of the map). After login it shows your saved trips and quick one-click day plans.
- **Login and sign-up:** email and password, or **Sign in with Google** (optional, see below). The planner, the algorithm lab, places and saved trips need an account.
- **Plan a trip:** start, leaving time, hours, interests, places, route priority and road closures, with a map, a timeline and a replay of the A* search.
- **Algorithm lab:** BFS, DFS, UCS, GBFS and A* on the same start and goal, with cost, nodes expanded, run time and an animated replay on the road map. It also shows the benchmark and the rating-model results.
- **Saved trips:** reopen, export or delete trips stored in the database.
- **Places:** photos and details of all 25 places. Admins can edit opening hours, visit time, interests and description.
- **Settings:** language (English or Urdu, right-to-left), light, dark or system theme, text size, spacing, reduced motion, planner defaults, export or delete saved trips, log out everywhere.
- **Credits:** author and licence for every photo.

**Planner**

- 4 starting points (Attock City, Wah Cantt, Islamabad, Rawalpindi), 25 places, 44 map points and 73 roads, stored in a SQLite database.
- 7 interests: history, nature, photography, religious, family, adventure, food.
- Fastest or shortest route priority.
- Road closures you can switch on to test the planner. A place with no open road is left out with a clear reason.
- Opening-hours check on arrival, with waiting time when a place has not opened yet.
- "Choose places for me" picks up to 8 places that match your interests, nearest to your start first.
- Rate a plan from 1 to 5 stars. Ratings are stored for future model training.
- Model estimate of the plan rating (shown only when a model has been trained).

## Setup and running the full project

You need **Python 3.10 or newer**, **Node.js 18 or newer** and **Git**. The steps below use Windows PowerShell. Mac and Linux differences are marked.

### Step 1. Get the code

```powershell
git clone https://github.com/245219-glitch/smart_attock.git
cd smart_attock
```

### Step 2. Python environment and backend packages

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1                 # Mac/Linux:  source .venv/bin/activate
pip install -r backend/requirements.txt
pip install -r backend/requirements-ml.txt     # rating model
pip install -r backend/requirements-dev.txt    # tests
```

If PowerShell refuses to run the activate script, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once and try again.

### Step 3. Settings file (optional)

```powershell
copy backend\.env.example backend\.env
```

Everything works without editing it. Fill in `GOOGLE_CLIENT_ID` only if you want Google sign-in (see [Google sign-in](#google-sign-in)). `backend/.env` is git-ignored and must never be uploaded.

### Step 4. Train the rating model (optional)

The repository already contains a trained model. To rebuild it:

```powershell
cd backend
python -m ml.simulate_data --n 3000        # builds the simulated dataset
python -m ml.train                         # compares 4 models, saves the best one
cd ..
```

Without a model the app still works. Trips just show no "Model estimate".

### Step 5. Run the tests

```powershell
cd backend
python -m pytest -q                        # expect: 94 passed
cd ..
```

### Step 6. Start the backend (Terminal 1)

```powershell
cd backend
python app.py
```

Flask runs on http://localhost:5000. The database `backend/smart_attock.db` and the secret key file `backend/.secret_key` are created on first start. Leave this terminal open.

### Step 7. Start the frontend (Terminal 2)

Open a second PowerShell window in the project folder:

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**, choose **Create account**, then open **Plan a trip**.

### Run as one server (optional)

```powershell
cd frontend
npm install
npm run build
cd ..\backend
python app.py
```

Now the built website and the API are both on **http://localhost:5000**. This is also how the deployed site runs.

### Make an admin (to edit places)

Create the account on the website first, then:

```powershell
cd backend
python make_admin.py you@example.com            # add --remove to undo
```

### Console demo and benchmark

```powershell
cd backend
python run_demo.py                         # A* trace, fastest vs shortest, closed road, unreachable goal
python benchmark.py                        # about one minute; writes backend/results/
```

### Common problems

| Problem | Fix |
|---|---|
| Blank page after updating files | Run `npm install` again in `frontend`, then restart `npm run dev` |
| "Could not load the places" | The backend is not running. Start `python app.py` in `backend` |
| Photos are missing | Run `npm run photos` in `frontend` (needs internet, fetches only missing photos) |
| Google button does not appear | `GOOGLE_CLIENT_ID` is empty in `backend/.env`. Email sign-up works without it |
| Port 5000 or 5173 already in use | Close the other program, or stop the old terminal with Ctrl+C |
| Old saved trips after an update | They are kept. The database adds new columns automatically |
| Model estimate is missing | Run Step 4, then restart `python app.py` |

## Google sign-in

Optional. Without it, email and password sign-up still works.

1. In Google Cloud Console create an OAuth client of type **Web application**.
2. Add your site address under **Authorized JavaScript origins**: `http://localhost:5173` for local use, and your live address after deployment.
3. Put the client ID in `backend/.env` as `GOOGLE_CLIENT_ID=...` (or in the host's environment settings when deployed).

The browser only receives an ID token from Google. The server checks its signature, audience and expiry before it signs anyone in. No client secret is needed or stored.

## Deployment

The Flask server also serves the built React app, so one web service is enough (Render, for example).

| Setting | Value |
|---|---|
| Build command | `pip install -r backend/requirements.txt -r backend/requirements-ml.txt gunicorn && cd frontend && npm install && npm run build` |
| Start command | `cd backend && gunicorn app:app --bind 0.0.0.0:$PORT` |
| Environment | `SECRET_KEY` (any long random text), `GOOGLE_CLIENT_ID` (optional), `PYTHON_VERSION`, `NODE_VERSION=20` |

On a free host the disk is reset on every restart, so accounts and saved trips in SQLite are lost while the places are re-created automatically. Use a paid disk or a Postgres database (`DATABASE_URL`) to keep data.

## Usage and example

1. Create an account and open **Plan a trip**.
2. Pick **Attock City**, leave at **09:00**, **9 hours**, interests **History** and **Photography**.
3. Tick **Attock Fort, Attock Khurd, Kund Park, Taxila Museum** and press **Build my trip**.

Output (real run):

```
Plan (fastest):
 1. Attock Fort    arrive 9:28 AM   leave 10:28 AM
 2. Attock Khurd   arrive 10:36 AM  leave 11:21 AM
 3. Kund Park      arrive 11:39 AM  leave 1:09 PM
 4. Taxila Museum  arrive 2:47 PM   leave 4:17 PM
Back in Attock City by 5:20 PM | 24 visiting orders tried
```

**Road closure example.** Close "Attock Bridge Jct - Attock Fort" and "Attock Fort - Attock Khurd", then plan Attock Fort and Kund Park. Attock Fort is left out with the reason "No road route exists from Attock City to Attock Fort" and Kund Park is still visited.

## Accounts and privacy

- Passwords are stored only as salted hashes. A login returns a signed token that the browser sends with each request.
- Passwords must have at least 8 characters. After 5 wrong attempts in 10 minutes, login is paused for a few minutes.
- The planner, lab, places and trips need a login. Each account sees only its own saved trips.
- Editing places needs an admin account (`make_admin.py`), because sign-up does not prove who owns an email address.
- The secret key used to sign tokens is read from the `SECRET_KEY` environment variable, or generated once into `backend/.secret_key`, which is git-ignored.
- **No passwords or API keys are stored in this repository.** `.env`, `.secret_key` and `*.db` are in `.gitignore`.
- Trip data is not sent to any external routing service; routes come from the project's own graph.

## Tests

```powershell
cd backend
python -m pytest -v
```

94 tests cover A* correctness, the heuristic never overestimating for every pair of nodes (both objectives), every search strategy, unreachable goals, road closures, opening hours, picking at most 8 places automatically, invalid input, the API (every planner route refuses requests without a login), accounts (sign-up, login, Google token checks, throttling, private trips, admin-only place editing, database upgrade), the benchmark checks and the ML pipeline (including that the scaler is fitted on training data only).

## Evaluation

### Search algorithms (`python benchmark.py`)

4,200 cases (100 start and goal pairs with all roads open, and 2,000 scenarios with 3 random closed roads, each for the fastest and the shortest route), 21,000 searches, **0 invalid paths**, 196 cases with no path where all five algorithms agreed. Results with all roads open, fastest route:

| Algorithm | Optimal | Avg extra cost vs optimal | Avg nodes expanded |
|---|---|---|---|
| BFS | 34.0% | 15.9% | 24.8 |
| DFS | 8.0% | 492.9% | 23.3 |
| UCS | 100% | 0% | 23.5 |
| GBFS | 40.0% | 11.3% | 5.0 |
| A* | 100% | 0% | 19.7 |

For the shortest route, A* expands 14.6 nodes on average against 22.5 for UCS. Full tables and every run are in `backend/results/`. Run times depend on the computer that runs the script, and the time difference between A* and UCS is small.

### Rating model (`python -m ml.train`)

70% train / 15% validation / 15% test (3,000 simulated rows). Settings and the final model are chosen on validation data, and the test set is used once. Test error in stars (lower is better):

| Model | Test MAE | Test RMSE |
|---|---|---|
| Baseline (always the average) | 0.914 | 1.160 |
| Linear Regression (selected on validation) | 0.490 | 0.610 |
| KNN (k=25) | 0.472 | 0.612 |
| Decision Tree (depth 5) | 0.469 | 0.620 |
| ANN (MLP, 32 and 16 neurons) | 0.458 | 0.577 |

The four models are close to each other, so the choice between them is not strong. Full table: `backend/ml/results/ml_metrics.md`.

**Important:** the ratings used for training are **simulated** (`backend/ml/simulate_data.py`) because the app has no real ratings yet. The model learns the simulation rule, not real tourist taste. The numbers show that the pipeline works, not that the model predicts real visitors. Real star ratings collected through the app can replace the simulated data.

## API

| Method | Endpoint | Login | Purpose |
|---|---|---|---|
| GET | `/api/health` | no | Server and database check |
| GET | `/api/preview` | no | The small amount of data the home page shows to visitors |
| GET | `/api/auth/config` | no | Whether Google sign-in is on |
| POST | `/api/auth/register` | no | Create an account |
| POST | `/api/auth/login` | no | Log in, returns a token |
| POST | `/api/auth/google` | no | Sign in with a Google ID token |
| GET | `/api/auth/me` | yes | Who is logged in |
| POST | `/api/auth/logout-all` | yes | Sign out of every device |
| GET | `/api/setup` | yes | Starts, places, roads, nodes and interests for the UI |
| POST | `/api/plan` | yes | Build a trip (`start`, `depart`, `hours`, `interests`, `places`, `objective`, `closed_roads`) |
| POST | `/api/compare` | yes | Run BFS, DFS, UCS, GBFS and A* for `start` and `goal` |
| GET/POST | `/api/trips` | yes | List and save your trips |
| GET/DELETE | `/api/trips/<id>` | yes | Open or delete one of your trips |
| POST | `/api/feedback` | yes | Star rating for a trip (future training data) |
| GET | `/api/feedback` | admin | All ratings |
| GET | `/api/places` | yes | List places |
| PUT | `/api/places/<name>` | admin | Edit a place |
| GET | `/api/stats` | yes | Dashboard numbers |
| GET | `/api/results` | yes | Benchmark and rating-model results |

## Project structure

```
smart_attock/
├── backend/
│   ├── app.py                 Flask API (also serves the built website)
│   ├── auth.py                accounts, tokens, Google token check, login throttling
│   ├── planner.py             graph, A*, BFS/DFS/UCS/GBFS, objectives, closures, trip planner
│   ├── scoring.py             place score (rule-based)
│   ├── models.py, seed.py     database tables and data loading
│   ├── make_admin.py          gives an account permission to edit places
│   ├── benchmark.py           algorithm evaluation
│   ├── run_demo.py            console demo
│   ├── data/places.json       places, opening hours, roads
│   ├── ml/                    features, simulated data, training, prediction, saved model
│   ├── results/               benchmark tables and CSV
│   ├── tests/                 pytest suite
│   ├── .env.example           settings template (copy to .env, never commit .env)
│   └── requirements*.txt
├── frontend/                  React (Vite) website
│   ├── public/photos/         place photos
│   ├── scripts/get-photos.mjs downloads the photos
│   └── src/
│       ├── App.jsx, auth.jsx, settings.jsx, api.js, photos.js, styles.css
│       ├── i18n/              English and Urdu texts
│       ├── components/        Layout, PlannerForm, MapView, Results, Replay, RoadStage, PlaceCard, TripList, GoogleButton
│       └── pages/             Home, Login, Planner, Lab, Trips, Places, Settings, Credits
└── docs/                      report, slides, workflow diagram, screenshots
```

## Limitations

- The road graph is simplified: 73 roads between 44 map points, not a full road map. Route lines are straight segments between those points.
- Coordinates, road minutes, kilometres and opening hours are approximate sample data. Some places, such as Attock Fort and Tarbela Dam, have restricted public access. Confirm details before real travel.
- Opening hours are one daily range per place, with no weekly closing days.
- The plan search tries every visiting order, so it is limited to 8 places per trip (40,320 orders).
- The rating model is trained on simulated ratings (see above).
- Login tokens are kept in the browser's local storage, which is acceptable for a course project but not for a production site.
- The map needs an internet connection for map tiles, Leaflet and Google Fonts.

## Deliverables

- Report (PDF and Word): `docs/`
- Slides (PPTX): `docs/`
- Live deployment: https://tehreem369malik.pythonanywhere.com/

## License

MIT, see `LICENSE`.
