# Smart Attock

![React](https://img.shields.io/badge/React-18-61dafb) ![Flask](https://img.shields.io/badge/Flask-3-black) ![SQLite](https://img.shields.io/badge/SQLite-database-003B57) ![Tests](https://img.shields.io/badge/tests-65%20passing-2ea44f)

A day-trip planner for Attock and nearby places. You choose where you start, when you leave, how many hours you have and which places you want. Smart Attock finds the best order to visit them, checks every stop against its opening hours, and draws the route on a map.

**Course project:** Complex Computing Activity, Artificial Intelligence Lab, Fall 2026

| | |
|---|---|
| University | Air University, Kamra Campus |
| Department | Computer Science |
| Class | BSCS-F24B (VB) |
| Instructor | Mustajab Hussain |
| Student | Tehreem Malik, registration ID 245219 |
| Repository | https://github.com/245219-glitch/smart_attock |

## What the AI does

| Part | Algorithm | Where |
|---|---|---|
| Route finding between two places | **A\*** search, f(n) = g(n) + h(n), written in the Lab 8 style (frontier of paths, visited list) | `backend/planner.py` |
| Algorithm comparison | **BFS, DFS, UCS, Greedy Best-First** and A* run on the same trip | `backend/planner.py`, `backend/benchmark.py` |
| Competing goals | Fastest route (minutes) or shortest route (km), each with its own admissible heuristic | `backend/planner.py` |
| Obstacles | Any road can be closed. The search must go around it, or report that no route exists | `backend/planner.py` |
| Visiting order | Every order of the chosen places is simulated against opening hours and the time budget; the best interest score wins | `backend/planner.py` |
| Plan rating | **Linear Regression, KNN, Decision Tree and ANN (MLP)** are compared; the best one on validation data predicts how much a visitor will like a plan | `backend/ml/` |

## Features

- Choose a start (Attock City, Wah Cantt, Islamabad), leaving time, hours available and interests.
- 10 places, 20 map points and 31 roads, stored in a SQLite database.
- Fastest or shortest route priority.
- Road closures you can switch on to test the planner. A place with no open road is left out with a clear reason.
- Opening-hours check on arrival, with waiting time when a place has not opened yet.
- Interactive map showing the road network, closed roads and the A* route leg by leg.
- Compare panel: BFS, DFS, UCS, GBFS and A* side by side (cost, nodes expanded, run time).
- Save trips to the database, reopen them and delete them.
- Rate a plan from 1 to 5 stars. Ratings are stored for future model training.
- Model estimate of the plan rating (shown only when a model has been trained).

## Setup

You need **Python 3.10+** and **Node.js 18+**.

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

### 3. Optional: train the rating model

```bash
cd backend
python -m ml.simulate_data --n 3000      # builds the simulated dataset
python -m ml.train                       # compares 4 models, saves the best one
```

Restart `python app.py`. Each trip now shows a "Model estimate".

### Run as one server (optional)

```bash
cd frontend && npm run build
cd ../backend && python app.py           # serves the built app and the API on port 5000
```

## Usage and example

1. Pick **Attock City**, leave at **09:00**, **9 hours**, interests **History** and **Photography**.
2. Tick **Attock Fort, Attock Khurd, Kund Park, Taxila Museum** and press **Build my trip**.

Output (real run):

```
Plan (fastest):
 1. Attock Fort    arrive 9:28 AM   leave 10:28 AM   drive 28 min (23 km)
 2. Attock Khurd   arrive 10:36 AM  leave 11:21 AM   drive  8 min (4 km)
 3. Kund Park      arrive 11:39 AM  leave 1:09 PM    drive 18 min (13 km)
 4. Taxila Museum  arrive 2:49 PM   leave 4:19 PM    drive 100 min (97 km)
Back by 4:19 PM | 24 visiting orders tried | model estimate 5.0 / 5
```

**Road closure example.** Close "Attock Bridge Jct - Attock Fort" and "Attock Fort - Attock Khurd", then plan Attock Fort and Kund Park:

```
Visited: Kund Park
Left out: Attock Fort - No road route exists from Attock City to Attock Fort.
```

**Algorithm comparison example** (Attock City to Hasan Abdal, fastest):

| Algorithm | Minutes | Km | Nodes expanded | Optimal |
|---|---|---|---|---|
| BFS | 46 | 42 | 10 | no |
| DFS | 87 | 68 | 5 | no |
| UCS | 35 | 46 | 9 | yes |
| GBFS | 35 | 46 | 3 | yes |
| A* | 35 | 46 | 4 | yes |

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

65 tests cover A* correctness, the heuristic never overestimating for every pair of nodes (both objectives), every search strategy, unreachable goals, road closures, opening hours, invalid input, the API, the benchmark checks and the ML pipeline (including that the scaler is fitted on training data only).

## Evaluation

### Search algorithms (`python benchmark.py`)

1,260 start/goal cases (all roads open, and 20 scenarios with 3 random closed roads), 6,300 searches, **0 invalid paths**, 70 cases with no path where all five algorithms agreed. Results with all roads open, fastest route:

| Algorithm | Optimal | Avg extra cost vs optimal | Avg nodes expanded |
|---|---|---|---|
| BFS | 60.0% | 4.3% | 11.8 |
| DFS | 16.7% | 121.8% | 10.9 |
| UCS | 100% | 0% | 11.4 |
| GBFS | 66.7% | 4.1% | 4.1 |
| A* | 100% | 0% | 9.8 |

Full tables and every run are in `backend/results/`. Run times depend on the computer that runs the script. On this small map A* expands fewer nodes than UCS but is not faster in milliseconds, because computing the heuristic costs about as much as it saves.

### Rating model (`python -m ml.train`)

70% train / 15% validation / 15% test. Settings are chosen on validation data, and the test set is used once. Test error in stars (lower is better):

| Model | Test MAE | Test RMSE |
|---|---|---|
| Baseline (always the average) | 0.806 | 0.990 |
| Linear Regression | 0.425 | 0.540 |
| KNN (k=15) | 0.440 | 0.574 |
| Decision Tree (depth 8, selected on validation) | 0.435 | 0.573 |
| ANN (MLP) | 0.455 | 0.572 |

**Important:** the ratings used for training are **simulated** (`backend/ml/simulate_data.py`) because the app has no real ratings yet. The model learns the simulation rule, not real tourist taste. The numbers show that the pipeline works, not that the model predicts real visitors. Real star ratings collected through the app can replace the simulated data.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Server and database check |
| GET | `/api/setup` | Starts, places, roads, nodes and interests for the UI |
| POST | `/api/plan` | Build a trip (`start`, `depart`, `hours`, `interests`, `places`, `objective`, `closed_roads`) |
| POST | `/api/compare` | Run BFS, DFS, UCS, GBFS and A* for `start` and `goal` |
| GET/POST | `/api/trips` | List and save trips |
| GET/DELETE | `/api/trips/<id>` | Open or delete a saved trip |
| GET/POST | `/api/feedback` | Star ratings (future training data) |
| GET/PUT | `/api/places` | List and edit places |

## Project structure

```
smart_attock/
├── backend/
│   ├── app.py                 Flask API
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
├── frontend/                  React (Vite) app
│   └── src/components/        Navbar, Hero, PlannerForm, MapView, Results, ComparePanel, SavedTrips, HowItWorks
└── docs/                      report, slides, workflow diagram, screenshots
```

## Limitations

- The road graph is simplified: 31 roads between 20 map points, not a full road map. Route lines are straight segments between those points.
- Coordinates, road minutes, kilometres and opening hours are approximate sample data. Some places, such as Attock Fort and Tarbela Dam, have restricted public access. Confirm details before real travel.
- Opening hours are one daily range per place, with no weekly closing days.
- The plan search tries every visiting order, so it is limited to 8 places per trip (40,320 orders).
- The rating model is trained on simulated ratings (see above).
- The map needs an internet connection for map tiles, Leaflet and Google Fonts.

## Privacy and safety

No accounts and no personal data are stored. Saved trips and ratings contain only the trip choices. Trip data is not sent to any external routing service; routes come from the project's own graph. No passwords or API keys are used or stored in this repository.

## Deliverables

- Report (PDF): `docs/` (added at submission)
- Slides (PPTX): `docs/` (added at submission)
- Live deployment: not deployed (optional)

## License

MIT, see `LICENSE`.