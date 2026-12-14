# Smart Tourism (React + Flask + SQLite)

![React](https://img.shields.io/badge/React-18-61dafb) ![Flask](https://img.shields.io/badge/Flask-3-black) ![SQLite](https://img.shields.io/badge/SQLite-db-003B57) ![Tests](https://img.shields.io/badge/tests-142%20passing-2ea44f)

An AI day-trip planner for Attock, Taxila and Islamabad. The visitor picks a start, a leaving time,
the hours they have, their interests and the places they want to see. The planner searches a weighted
road graph for each drive, checks every stop against its opening hours, leaves time to drive home, and
returns the itinerary that fits the most of what they enjoy.

**Course project:** Complex Computing Activity, Artificial Intelligence Lab, Fall 2026

| | |
|---|---|
| University | Air University, Kamra Campus |
| Department | Computer Science |
| Class | BSCS-F24B (VB) |
| Instructor | Mustajab Hussain |
| Student | Tehreem Malik, registration ID 245219 |
| Repository | https://github.com/245219-glitch/smart_attock |

The core AI is classical search, written from scratch, at two levels:
- **Route search** for each drive: BFS, DFS, uniform-cost search, greedy best-first search and A\*.
- **Stop ordering** for the whole day: exact branch and bound, compared with greedy nearest-place,
  simulated annealing and a genetic algorithm.

No ready-made routing service is used anywhere.

### The website
| Page | What it does |
|---|---|
| **Home** `/` | Introduction, six ready-made sample trips (one click builds the plan), links to every section |
| **Plan a trip** `/plan` | The planner form, a map with clickable road closures, the results with a **day timeline** |
| **Algorithm lab** `/lab` | **Watch a search** step by step on the map; compare the five route searches; compare the four stop-ordering strategies; benchmarks over many trips |
| **Saved trips** `/trips` | Trips saved to your account (or this browser, as a guest); open one back in the planner or delete it |
| **How it works** `/about` | The method, the checks behind each claim and the learned-ranking card |
| **Sign in / Join** `/login` `/register` | Email and password sign-in; sign up as a traveler or apply as a local guide |
| **My account** `/account` | Profile, usual starting point, password, guide application, sign out everywhere |
| **Guide desk** `/guide` | Guides and admins edit place hours, visit times, tags and descriptions |
| **Admin** `/admin` | Approve guides, change roles, disable accounts, read feedback and the place-edit log |

### Accounts and roles
| Role | How you get it | What it can do |
|---|---|---|
| **Guest** | No sign-in | Plan trips, use the lab, save trips in this browser |
| **Traveler** | Sign up | + trips kept on the account on any device, usual starting point, profile |
| **Local guide** | Sign up as a guide (or apply from *My account*), then an admin approves | + edit place details; every edit is logged with the guide's name |
| **Admin** | `ADMIN_EMAIL` / `ADMIN_PASSWORD`, or promoted by another admin | + manage users and roles, approve guides, read feedback and the edit log |

How it is built (`backend/smart_tourism/auth.py`):
- Passwords are hashed with Werkzeug (scrypt/pbkdf2). Sign-in is Flask's signed session cookie:
  `HttpOnly`, `SameSite=Lax`, 14 days, `Secure` when `SESSION_COOKIE_SECURE=1`.
- Every API route that needs a role uses `@require("<permission>")`: **401** when signed out, **403** when the
  role is not allowed. Roles are read from the database on every request, so a promotion or a disabled
  account takes effect at once. Changing your password or *Sign out everywhere* ends every other session.
- Failed sign-ins are throttled (8 per 15 minutes per address and email). Changing requests that carry the
  sign-in cookie must come from this site (Origin check).
- Guest trips move to the account when that browser signs in. An admin cannot demote or disable themselves,
  and the last admin can never be removed.
- **Sign in with Google** (optional): set `GOOGLE_CLIENT_ID` and a Google button appears on sign-in, sign-up
  and *My account*. The browser gets an ID token from Google; `POST /api/auth/google` checks its signature,
  audience (your client id), issuer, expiry and verified email with `google-auth`, then signs the user in
  or creates a traveler (or guide applicant). An existing email-and-password account is never linked
  automatically, because sign-up emails are not verified: its owner signs in with the password and presses
  *Connect Google* on *My account*. Google-only accounts can set a password later, and can only disconnect
  Google once they have one.
- `python app.py` creates three demo accounts (password `demo-pass-2026`): `traveler@example.com`,
  `guide@example.com`, `admin@example.com`, shown as one-click buttons on the sign-in page.
  Production (`wsgi.py`, Docker) never does this unless `DEMO_USERS=1`.

---

## Quick start

### Development (two terminals)
```bash
# terminal 1 – API on http://127.0.0.1:5000
cd backend
pip install -r requirements-dev.txt
python app.py

# terminal 2 – React on http://localhost:5173
cd frontend
npm install
npm run dev
```
The database `backend/smart_tourism.db` is created and filled from `backend/data/places.json` on first run.

### Production, one server
```bash
cd frontend && npm ci && npm run build
cd ../backend && pip install -r requirements.txt
gunicorn --preload --workers 2 --threads 4 --bind 0.0.0.0:8000 wsgi:app
```
Flask serves the built React app and the API from the same origin, so no CORS set-up is needed.
On Windows, where gunicorn does not run, use `pip install waitress` and `waitress-serve --port=8000 wsgi:app`.

### Docker
```bash
docker build -t smart-tourism .
docker run -p 8000:8000 -v smart_tourism_data:/data \
  -e GOOGLE_CLIENT_ID=<your-client-id>.apps.googleusercontent.com \
  -e ADMIN_EMAIL=you@example.com -e ADMIN_PASSWORD=<a-long-password> -e SESSION_COOKIE_SECURE=1 smart-tourism
```
The image builds the frontend, installs only the runtime requirements, runs as a non-root user, keeps the
SQLite database on the `/data` volume and has a health check on `/api/health`. It works as-is on any host
that runs a Dockerfile (Render, Railway, Fly.io, a VPS).

### Environment variables (all optional, see `.env.example`)
| Variable | Purpose |
|---|---|
| `DATABASE_URL` | SQLAlchemy URL. Default `sqlite:///backend/smart_tourism.db` (`/data/...` in Docker). |
| `SECRET_KEY` | Signs the session cookie. Unset = a random key is generated once and kept in the database. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Creates (or resets) this admin account at start-up. Use this for the first admin. |
| `GOOGLE_CLIENT_ID` | OAuth **Web application** client id from Google Cloud. Unset = no Google button. |
| `SESSION_COOKIE_SECURE` | `1` when the site is served over HTTPS (recommended in production). |
| `DEMO_USERS` | `1` creates the three demo accounts. On by default for `python app.py` only. |
| `ADMIN_TOKEN` | Optional, for scripts: `Authorization: Bearer <token>` acts as an admin on the API. |
| `CORS_ORIGINS` | Comma-separated origins, only if the frontend is hosted on another domain. |
| `PORT` | Port for `python app.py` and the Docker image. |

### Tests, metrics and the model
```bash
cd backend
python -m pytest -q               # 142 automated tests (33 for accounts, roles and Google)
python scripts/evaluate.py        # writes reports/search_metrics.md, search_metrics.csv, ordering_metrics.csv
python ml/train_model.py          # retrains ml/model.json and writes ml/REPORT.md
python scripts/run_demo.py        # console trace for screenshots
python scripts/build_dataset.py   # regenerates data/places.json from the hand-designed graph
```
GitHub Actions (`.github/workflows/ci.yml`) runs the tests and the frontend build on every push.

---

## The AI problem

| | |
|---|---|
| **State** | the node the car is at (route search); the place, the clock and the set of places already visited (itinerary search) |
| **Actions** | drive along an open road; visit a reachable place next |
| **Path cost** | drive **minutes** (fastest) or **km** (shortest), chosen by the user |
| **Goal** | reach the next place (route search); the best feasible itinerary (itinerary search) |
| **Constraints** | opening and closing times, the hours available including the drive home, closed roads |

### Graph
40 nodes (4 starting points, 24 attractions, 12 junctions) and 57 two-way roads. Each road has both a
length in km and a drive time in minutes, derived the same way for every road from the straight-line
distance, a detour factor and a road-type speed (motorway, highway, local, hill). The motorway is longer
but faster than the GT Road, so **fastest and shortest routes really differ**: from Attock City to Golra
Railway Museum the fastest route takes 67 min over 83.8 km, the shortest is 80.2 km but takes 91 min.

### Obstacles
Two roads start closed (a flooded road and a landslide). Any road can be closed or reopened by clicking it
on the map or from the list in the form. Because the flooded road is closed, **Makhad Sharif has no path at
all** until it is reopened, which is how the app demonstrates unreachable goals.

### Search strategies (`backend/smart_tourism/ai/search.py`)
All five share one graph-search loop with a visited set. Only the rule for the next path differs:

| Strategy | Frontier order | Optimal? | Notes |
|---|---|---|---|
| BFS | FIFO queue | for number of roads only | ignores minutes and km |
| DFS | LIFO stack | no | first path it meets |
| UCS | lowest g(n) | yes | no heuristic |
| Greedy best-first | lowest h(n) | no | fewest expansions, but often a worse route |
| **A\*** | lowest g(n) + h(n) | **yes** | default |

Each result reports the path, its cost, minutes and km, nodes expanded, paths generated, peak frontier size
and run time in milliseconds. The planner can use any of the five (form → *Search algorithm*), and the
**Compare** section runs all five side by side, or benchmarks them on every start × place pair.

### Heuristic
h(n) = straight-line (haversine) km to the goal for the km metric, and that distance × 0.5 min/km (a
straight-line 120 km/h) for the minutes metric. A road is never shorter than the straight line and no road
in the dataset averages more than 120 km/h in a straight line, so h never overestimates. This is no longer
just a claim: `check_heuristic()` compares h(n) with the exact Dijkstra cost for all 1,560 ordered node pairs
and also checks consistency (h(a) ≤ c(a,b) + h(b)) on every road. Both metrics pass; the test suite fails if
they ever stop passing, and a test proves the check does catch an overestimating heuristic.

### Stop ordering (`backend/smart_tourism/ai/itinerary.py`)
Four interchangeable strategies decide which places to visit and in what order. All are judged the same
way: highest interest score, then the earliest finish.

| Strategy | Idea | Guarantee |
|---|---|---|
| **Branch and bound** (default) | depth-first over visiting orders with pruning | exact: proves the best plan |
| Greedy nearest place | always drive to the closest place that still fits | none; fastest |
| Simulated annealing | random swap / move / reverse moves, sometimes accepting worse orders early | none; usually optimal |
| Genetic algorithm | population of orders, tournament selection, ordered crossover, swap mutation, elitism | none; usually optimal |

Annealing and the genetic algorithm are seeded, so results are reproducible. The heuristics work on full
orders and skip stops that do not fit at their turn; any feasible plan can be reached that way, so they can
reach the true optimum.

The exact strategy is a depth-first branch-and-bound search over visiting orders. A stop is added only if the place is reachable,
still open on arrival, can be visited before closing, and still leaves time to drive home. The best plan
has the highest interest score, then the earliest finish. Pruning: an upper bound on the score still
available, a lower bound on the finish time, and dominance (same position and same places visited, but
later and no better). A test checks it against brute force on random cases. Ten places plan in well under
a second.

Every place left out gets a plain reason: **No path**, **Closed on arrival**, **Not enough time before it
closes**, **Too little time**, or *fits on its own but not with the higher-value stops*.

---

## Why this is not a routine problem
1. **Two levels of search.** Route search runs inside an itinerary search whose feasibility depends on the
   clock: the same place is valid at 10:00 and invalid at 16:00, so plain shortest paths are not enough.
2. **Competing objectives.** Minutes and km are different cost functions with different optimal paths, each
   with its own admissible heuristic. A third objective, interest score, decides which places to keep.
3. **Dynamic obstacles.** Road closures change the graph per request and can disconnect it. Every
   strategy has to end cleanly with *no path* instead of failing.
4. **Hard time windows plus a return constraint.** Opening hours, waits for opening, closing times and the
   drive home all have to fit inside the user's hours.
5. **Combinatorial growth.** Ten places have 10! = 3.6 million orders. Branch and bound with dominance cuts
   this to at most tens of thousands of partial orders while staying exact (checked against brute force in the tests).
6. **Verified, not assumed, admissibility** across every node pair for both metrics.
7. **Exact versus approximate search.** The same ordering problem is solved exactly and by three
   metaheuristics, and their quality and cost are measured against each other.

---

## Results (from `reports/search_metrics.md`)
96 start × place pairs; 4 are unreachable with the default closures.

**Fastest route (minutes)**

| Strategy | Valid paths | Optimal | Above optimal | Mean nodes expanded |
|---|---|---|---|---|
| BFS | 100% | 83.7% | 4.39% | 23.44 |
| DFS | 100% | 12.0% | 283.98% | 23.58 |
| UCS | 100% | 100% | 0% | 21.32 |
| Greedy best-first | 100% | 76.1% | 4.66% | 7.06 |
| **A\*** | 100% | **100%** | 0% | **18.02** |

**Shortest route (km):** A\* is optimal on all pairs with 13.81 nodes expanded on average, against 20.34
for UCS. All strategies answer *no path* correctly for the 4 unreachable pairs. Execution times (median, in
ms) are in the full report; on a graph this small a median search takes a few hundredths of a millisecond, and computing the
heuristic can cost more time than the nodes it saves, so nodes expanded is the fairer measure of effort.

**Stop ordering (40 random trips of 5-9 places)**

| Strategy | Best plan found | Mean score gap | Worst score gap | Work per trip |
|---|---|---|---|---|
| **Branch and bound** | **100%** | 0% | 0% | 850 partial plans |
| Greedy nearest place | 5% | 29.3% | 73.3% | 25 stop checks |
| Simulated annealing | 100% | 0% | 0% | 1,680 orders simulated |
| Genetic algorithm | 85% | 0% | 0% | 286 orders simulated |

The genetic algorithm always matched the best score; in 15% of trips it finished a little later.
Greedy is the quickest but loses almost a third of the plan's value on average.

### Setting up Sign in with Google
1. Google Cloud Console → *APIs & Services* → *Credentials* → your **OAuth client ID** of type
   **Web application** (an API key is not the same thing; the id ends in `.apps.googleusercontent.com`).
2. Under **Authorized JavaScript origins** add every address you open the site on, exactly:
   `http://localhost:5173` (Vite dev), `http://localhost:5000` (Flask) and your real domain, e.g.
   `https://smarttourism.example.com`. No redirect URI is needed (the button uses a popup).
   Open the site as `localhost`, not `127.0.0.1`: Google only allows the names you list.
3. *OAuth consent screen*: app name, support email, and while it is in *Testing* add your Google accounts as
   test users (or publish it). The scopes needed are just `openid`, `email` and `profile`.
4. Copy `.env.example` to `.env` in the project folder and set
   `GOOGLE_CLIENT_ID=1234-abc.apps.googleusercontent.com` (or set it as an environment variable),
   then `pip install -r backend/requirements.txt` (adds `google-auth`) and restart the server.
The client id is public (it is in every page that shows the button); there is no client secret to keep.

## Automated tests (`backend/tests/`, 142 tests)
- **Normal trip:** times chain correctly, every visit is inside opening hours, the trip ends inside the hours.
- **Closed on arrival**, **not enough time before closing**, **too little time** (1 hour for Tarbela Dam).
- **No path:** an isolated node in a test graph for all five strategies; closures that cut off a goal;
  Makhad Sharif in the real data; the planner and the API return a reason instead of crashing.
- **Heuristic never overestimates** and is consistent for both metrics, over all node pairs.
- **Path validity** for every strategy on every pair; **UCS and A\* optimal** against Dijkstra; A\* never
  expands more nodes than UCS.
- Branch and bound equals brute force; obstacles force detours; input validation; API ownership of saved
  trips; admin protection; server-side re-planning on save.
- **Stop ordering:** every strategy returns a feasible plan; exact is never beaten; annealing and the
  genetic algorithm usually reach the optimum; results are reproducible.
- **Search trace:** the animation frames match the search; A\* expands nodes in non-decreasing f.
- **Accounts (`test_auth.py`):** sign-up validation, hashed passwords, cookie flags, sign-in throttling, guide
  approval, what each role may and may not do, admin self-demotion and last-admin rules, disabled accounts,
  trips following the account across devices, password change signing out other devices, cross-site
  blocking, demo/env admin accounts, and upgrading a database from the previous version.
- **Google (`test_google.py`):** new account, returning sign-in, guide applicants, forged or missing tokens,
  no automatic linking to password accounts, connect and disconnect, setting a first password, disabled
  accounts, guest trips moving over, and the database upgrade for the new columns.

---

## Optional learned ranking (`backend/ml/`)
> **Trained on synthetic data.** The ratings table is empty, so visitor ratings are simulated and every
> row in `ml/data/ratings_dataset.csv` has `source = synthetic`.

- **Model:** Logistic Regression (scikit-learn) predicting *liked = rating ≥ 4* from interest matches, place
  tags, visit length and drive time.
- **Method:** stratified 80/20 train/test split; StandardScaler fitted inside the Pipeline on the training
  set only; C and class weighting chosen by 5-fold cross-validation on the training set; test set used once.
- **Test results:** accuracy 74.0%, precision 57.7%, recall 71.5%, F1 63.9%, ROC AUC 0.81, against an F1
  of 60.7% for an "any interest matches" rule and 0% for the majority class. Confusion matrix and details are
  in `ml/REPORT.md`, and shown on the site under *How it works*.
- **Use:** choose *Rank places by → Learned model*. The rules scorer stays the default. The model is stored as
  plain numbers in `ml/model.json`, so the server needs no scikit-learn. Real star ratings from the site are
  saved with the stops they rated; `python ml/train_model.py` adds them as `source = real` rows.

---

## Map
The map draws only the project's own road graph: grey lines are roads, red dashed lines are closures, the
orange line is the planned route and the blue dashed line is the drive home. The earlier blue line from the
public OSRM routing service has been removed, so every line on the map comes from this project's search.
The background map tiles are from OpenStreetMap and are display only.

## Security and deployment fixes in this version
- Saving a trip re-runs the planner on the server; a plan sent by the browser is never stored.
- Saved trips belong to the signed-in account, or for guests to an anonymous id kept in the browser, so
  visitors cannot see or delete each other's trips.
- Role-based access: editing places needs a guide or admin account, reading feedback and managing users
  needs an admin account (see *Accounts and roles*). `ADMIN_TOKEN` still works for scripts.
- Input validation on every endpoint, 64 KB request limit, JSON errors for every `/api` route, basic
  security headers, CORS limited to configured origins, debug mode off unless `FLASK_DEBUG=1`.
- A missing or unreachable place, a bad time or an unknown road id returns a clear 400 message, never a crash.
- The database reloads the graph automatically when the dataset version changes.

## API
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/setup` | places, starts, junctions, roads (with closures), interests, methods, model info |
| POST | `/api/plan` | `{start, places, depart, hours, interests, method, metric, closed_roads, return_to_start, scorer, ordering}` |
| POST | `/api/trace` | `{start, goal, method, metric, closed_roads}` → one search with every step, for the animation |
| POST | `/api/compare/routes` | `{start, goal, metric, closed_roads}` → all five route searches |
| POST | `/api/compare/orderings` | same body as `/api/plan` → all four ordering strategies |
| POST | `/api/benchmark/routes` | `{metric, closed_roads}` → metrics over every start × place pair |
| GET | `/api/benchmark/orderings` | the four ordering strategies on 20 fixed random trips |
| GET | `/api/heuristic-check` | admissibility and consistency for both metrics |
| GET | `/api/model` | model metrics |
| GET/POST | `/api/trips` | list / save trips for this browser (`X-Client-Id` header) |
| GET/DELETE | `/api/trips/<id>` | open / delete one of this browser's trips |
| POST | `/api/feedback` | star rating for a plan |
| GET | `/api/feedback` | ratings (admin) |
| GET / PUT | `/api/places[/<name>]` | read places / edit hours, visit time, tags (admin) |
| GET | `/api/health` | health check |

## Structure
```
backend/
  app.py                    development server            wsgi.py   production entry point
  smart_tourism/            the application package
    __init__.py             create_app() factory
    config.py               settings from environment variables
    extensions.py           the database object
    models.py, seed.py      tables, and loading data/places.json
    ai/                     the AI core (no Flask, testable on its own)
      graph.py              weighted road graph, closures, heuristic
      search.py             BFS, DFS, UCS, GBFS, A* and the step trace
      analysis.py           path validation, Dijkstra, heuristic check
      itinerary.py          trip problem + 4 stop-ordering strategies
      planner.py            validates requests and builds responses
      scoring.py            rules scorer and model inference
      benchmark.py          route and ordering benchmarks
      timeutil.py           clock helpers
    api/                    one Flask blueprint per area
      planner_routes.py     /setup, /plan, /health
      lab_routes.py         /trace, /compare/*, /benchmark/*, /heuristic-check, /model
      trip_routes.py        /trips, /feedback
      admin_routes.py       /places, feedback list (admin)
      web.py                serves the built React app
      helpers.py            shared request helpers
  scripts/                  evaluate.py, run_demo.py, build_dataset.py
  data/places.json          the dataset
  ml/                       train_model.py, model.json, REPORT.md, data/ (synthetic)
  tests/                    pytest suite
frontend/src/
  main.jsx, App.jsx         router and providers
  api/client.js             every call to the backend
  context/                  setup data, planner state, toasts
  pages/                    Home, Planner, Lab, Trips, About, NotFound
  components/
    layout/                 navbar, footer, page header
    home/ planner/ results/ lab/ trips/ about/ map/ common/
  data/sampleTrips.js       the ready-made trips
  lib/                      formatting and labels
  styles/                   one stylesheet per area + tokens.css
reports/                    search_metrics.md, search_metrics.csv, ordering_metrics.csv
Dockerfile, .github/workflows/ci.yml, .env.example
```

## Limitations
- Coordinates, opening hours and road figures are approximate estimates for a prototype, not surveyed data.
  Opening days and prayer-time closures are not modelled. Check locally before travelling.
- The learned ranking is trained on simulated ratings until real ones are collected.
- SQLite suits a single server. For several servers, set `DATABASE_URL` to PostgreSQL (add a driver such as
  `psycopg[binary]` to `requirements.txt`).

## License
MIT
