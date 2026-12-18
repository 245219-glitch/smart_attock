# Smart Attock

![React](https://img.shields.io/badge/React-18-61dafb) ![Flask](https://img.shields.io/badge/Flask-3-black) ![SQLite](https://img.shields.io/badge/SQLite-database-003B57) ![Tests](https://img.shields.io/badge/tests-75%20passing-2ea44f)

A day-trip planner for Attock, Taxila, Islamabad and Rawalpindi. You choose where you start, when you leave, how many hours you have and which places you want. Smart Attock finds the best order to visit them, checks every stop against its opening hours, and draws the route on a map. It is a small website with a login, a dashboard, a planner, an algorithm comparison page, a places editor and settings.

**Course project:** Complex Computing Activity, Artificial Intelligence Lab, Fall 2026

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

**Website pages**

- **Login page:** create an account, log in, or continue as a guest.
- **Dashboard:** saved trips, ratings, algorithm snapshot and model status.
- **Plan a trip:** start, leaving time, hours, interests, places, route priority and road closures, with a map and a timeline.
- **Compare algorithms:** BFS, DFS, UCS, GBFS and A* side by side (cost, nodes expanded, run time).
- **Saved trips:** reopen or delete trips stored in the database.
- **Places:** edit opening hours, visit time, interests and description (needs an account).
- **How it works:** benchmark and rating-model tables and an explanation of the planner.
- **Settings:** light, dark or system theme, text size, spacing, reduced motion, planner defaults, export or delete saved trips.

**Planner**

- 4 starting points (Attock City, Wah Cantt, Islamabad, Rawalpindi), 25 places, 44 map points and 73 roads, stored in a SQLite database.
- 7 interests: history, nature, photography, religious, family, adventure, food.
- Fastest or shortest route priority.
- Road closures you can switch on to test the planner. A place with no open road is left out with a clear reason.
- Opening-hours check on arrival, with waiting time when a place has not opened yet.
- "Choose places for me" picks up to 8 places that match your interests, nearest to your start first.
- Interactive map showing the road network, closed roads and the A* route leg by leg.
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

### Step 3. Train the rating model (optional but recommended)

```powershell
cd backend
python -m ml.simulate_data --n 3000        # builds the simulated dataset
python -m ml.train                         # compares 4 models, saves the best one
cd ..
```

Without this step the app still works. Trips just show no "Model estimate".

### Step 4. Run the tests

```powershell
cd backend
python -m pytest -q                        # expect: 75 passed
cd ..
```

### Step 5. Start the backend (Terminal 1)

```powershell
cd backend
python app.py
```

Flask runs on http://localhost:5000. The database `backend/smart_attock.db` and the secret key file `backend/.secret_key` are created on first start. Leave this terminal open.

### Step 6. Start the frontend (Terminal 2)

Open a second PowerShell window in the project folder:

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. The page asks you to log in: choose **Create account**, or **Continue as guest**.

### Run as one server (optional)

```powershell
cd frontend
npm install
npm run build
cd ..\backend
python app.py
```

Now the built website and the API are both on **http://localhost:5000**.

### Console demo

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
| `ImportError: cannot import name 'app'` | `backend/app.py` is incomplete. Replace it with the full file from the repository |
| Port 5000 or 5173 already in use | Close the other program, or stop the old terminal with Ctrl+C |
| Old saved trips after an update | They are kept. The database adds new columns automatically |
| Model estimate is missing | Run Step 3, then restart `python app.py` |

## Usage and example

1. Log in or continue as a guest. Open **Plan a trip**.
2. Pick **Attock City**, leave at **09:00**, **9 hours**, interests **History** and **Photography**.
3. Tick **Attock Fort, Attock Khurd, Kund Park, Taxila Museum** and press **Build my trip**.

Output (real run):

```
Plan (fastest):
 1. Attock Fort    arrive 9:28 AM   leave 10:28 AM   drive 28 min (23 km)
 2. Attock Khurd   arrive 10:36 AM  leave 11:21 AM   drive  8 min (4 km)
 3. Kund Park      arrive 11:39 AM  leave 1:09 PM    drive 18 min (13 km)
 4. Taxila Museum  arrive 2:47 PM   leave 4:17 PM    drive 98 min (84 km)
Back by 4:17 PM | 24 visiting orders tried | model estimate 4.6 / 5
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
| DFS | 301 | 267 | 23 | no |
| UCS | 35 | 46 | 12 | yes |
| GBFS | 35 | 46 | 3 | yes |
| A* | 35 | 46 | 5 | yes |

## Accounts and privacy

- Passwords are stored only as salted hashes. A login returns a signed token that the browser sends with each request.
- Passwords must have at least 8 characters. After 5 wrong attempts in 10 minutes, login is paused for a few minutes.
- Each account sees only its own saved trips. Guests share one guest list, so do not save private plans as a guest.
- Editing places needs an account.
- The secret key used to sign tokens is read from the `SECRET_KEY` environment variable, or generated once into `backend/.secret_key`, which is git-ignored. No passwords or API keys are stored in this repository.
- Trip data is not sent to any external routing service; routes come from the project's own graph.

## Tests

```powershell
cd backend
python -m pytest -v
```

75 tests cover A* correctness, the heuristic never overestimating for every pair of nodes (both objectives), every search strategy, unreachable goals, road closures, opening hours, picking at most 8 places automatically, invalid input, the API, accounts (sign-up, login, throttling, private trips, protected place editing, database upgrade), the benchmark checks and the ML pipeline (including that the scaler is fitted on training data only).

## Evaluation

### Search algorithms (`python benchmark.py`)

4,200 cases (100 start and goal pairs with all roads open, and 2,000 scenarios with 3 random closed roads, each for the fastest and the shortest route), 21,000 searches, **0 invalid paths**, 196 cases with no path where all five algorithms agreed. Results with all roads open, fastest route:

| Algorithm | Optimal | Avg extra cost vs optimal | Avg nodes expanded |
|---|---|---|---|
| BFS | 38.0% | 15.5% | 24.8 |
| DFS | 8.0% | 492.1% | 23.1 |
| UCS | 100% | 0% | 23.5 |
| GBFS | 42.0% | 11.5% | 5.1 |
| A* | 100% | 0% | 19.7 |

For the shortest route, A* expands 14.6 nodes on average against 22.4 for UCS. Full tables and every run are in `backend/results/`. Run times depend on the computer that runs the script, and the time difference between A* and UCS is small.

### Rating model (`python -m ml.train`)

70% train / 15% validation / 15% test. Settings are chosen on validation data, and the test set is used once. Test error in stars (lower is better):

| Model | Test MAE | Test RMSE |
|---|---|---|
| Baseline (always the average) | 0.846 | 1.034 |
| Linear Regression | 0.460 | 0.578 |
| KNN (k=25) | 0.476 | 0.606 |
| Decision Tree (depth 5) | 0.461 | 0.613 |
| ANN (MLP), selected on validation | 0.463 | 0.574 |

**Important:** the ratings used for training are **simulated** (`backend/ml/simulate_data.py`) because the app has no real ratings yet. The model learns the simulation rule, not real tourist taste. The numbers show that the pipeline works, not that the model predicts real visitors. Real star ratings collected through the app can replace the simulated data.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Server and database check |
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Log in, returns a token |
| GET | `/api/auth/me` | Who is logged in |
| GET | `/api/setup` | Starts, places, roads, nodes and interests for the UI |
| POST | `/api/plan` | Build a trip (`start`, `depart`, `hours`, `interests`, `places`, `objective`, `closed_roads`) |
| POST | `/api/compare` | Run BFS, DFS, UCS, GBFS and A* for `start` and `goal` |
| GET/POST | `/api/trips` | List and save your trips |
| GET/DELETE | `/api/trips/<id>` | Open or delete one of your trips |
| GET/POST | `/api/feedback` | Star ratings (future training data) |
| GET | `/api/places` | List places |
| PUT | `/api/places/<name>` | Edit a place (login required) |
| GET | `/api/stats` | Dashboard numbers |

## Project structure

```
smart_attock/
├── backend/
│   ├── app.py                 Flask API
│   ├── auth.py                accounts, tokens, login throttling
│   ├── planner.py             graph, A*, BFS/DFS/UCS/GBFS, objectives, closures, trip planner
│   ├── scoring.py             place score (rule-based)
│   ├── models.py, seed.py     database tables and data loading
│   ├── benchmark.py           algorithm evaluation
│   ├── run_demo.py            console demo
│   ├── data/places.json       places, opening hours, roads
│   ├── ml/                    features, simulated data, training, prediction
│   ├── results/               benchmark tables and CSV
│   ├── tests/                 pytest suite
│   └── requirements*.txt
├── frontend/                  React (Vite) website
│   └── src/
│       ├── App.jsx, auth.jsx, settings.js, api.js, shell.css
│       ├── components/        Layout, PlannerForm, MapView, Results, ComparePanel, SavedTrips, HowItWorks
│       └── pages/             Login, Dashboard, Planner, Places, Algorithms, Settings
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
- Live deployment: not deployed (optional)

## License

MIT, see `LICENSE`.
