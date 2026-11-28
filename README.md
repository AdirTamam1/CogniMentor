# CogniMentor

A full-stack research platform for board-based cognitive training studies — exercise authoring, participant sessions, live mediation, and statistical analysis in one system.

Final project built with [Zohar Mzhen](https://github.com/Mzhenian). I built the backend and much of the original client; see [My contribution](#my-contribution).

---

## What it does

CogniMentor supports a full research workflow around spatial-reasoning exercises on an 8-cell, 4-slot board:

- **Authoring** — researchers define exercises by rule, or upload a PNG of a board stage that a Python CV/OCR pipeline converts into structured JSON
- **Generation** — the server generates valid exercise sequences from a declarative pattern-logic spec
- **Sessions** — participants work through demo, training and mediated modes with progress tracked per session and step
- **Live mediation** — researchers start, monitor and stop mediation sessions against active participants in real time
- **Assistance** — graded hint and solver endpoints support participants mid-exercise
- **Analysis** — FWI-Heb and intervention-fidelity workflows feed an R pipeline producing statistics and plots

## Engineering highlights

**A declarative rule engine for exercise validity.** Exercises aren't hand-checked — each is defined by a `patternLogic` spec of composable operations (`rotate_clockwise`, `slot_progression`, `color_cycle`, `size_delta`, `target_color_sequence`, `delete_at`, and others). The validator applies the operation chain to each board in sequence and verifies the result matches the next board, so an invalid exercise can't be saved. Adding a new puzzle type means adding one operation, not new validation code.

**Content-addressed deduplication.** Generated exercises are hashed with an FNV-1a fingerprint over a canonicalized board representation — cells and slots sorted, shape/color/size normalized — so logically identical exercises hash identically regardless of key order or insertion history. A unique sparse index on the fingerprint makes duplicate prevention a database guarantee rather than application logic.

**Three languages in one request path.** A Node/Express server spawns Python for image parsing and R for statistics, with structured data crossing both boundaries. Process discovery, environment setup and error propagation across runtimes was a real design problem — the R dependency check runs automatically as an npm `pre` hook so a fresh clone works without manual setup.

**OCR on real-world input.** Stage images are photographs and scans, not clean renders, so the parser runs an OpenCV preprocessing chain ahead of Tesseract rather than relying on OCR alone.

## My contribution

**Backend — built end to end:**

- Express application bootstrap, middleware stack and server entry point
- JWT issuing and verification, plus the `requireAuth` middleware resolving tokens against two user collections
- All Mongoose models: `Exercise`, `Participant`, `MediationSession`, `ParticipantMediationLink`, `Statistic`
- `/exercises` — generation, hint/solver, session-step addressing, FWI retrieval
- `/mediations` — the full live-mediation lifecycle: start/stop (single and bulk), participant entry and leave, link and unlink, status queries
- `/participants` and `/avatars`
- `exerciseSequenceValidation.ts` — the rule engine described above
- `exerciseFingerprint.ts` — canonicalization and FNV-1a hashing for deduplication
- Database seeding and the smoke-test harness

**Client — original implementation of:**

`App.tsx` and the root controller, `AddExercise`, `Exercise`, `Board`, `ManageParticipants`, `ManageSystemUsers`, `ParticipantEntry`, `DashboardLayout`, `EmotionGauge`, plus the controller/hook/service layer connecting them to the API.

**Zohar built** the statistics subsystem (`/statistics`, the researcher dashboard, the R analysis pipeline), the Python stage parser, FWI-Heb and fidelity-intervention flows, password policy, and the localization and styling layers — including the later restructure of the client into `src/`.

> Note on the contributors graph: the `src/` restructure rewrote file authorship across the client, so GitHub attributes many files I originally wrote to the commit that moved them. `git log --numstat` reflects the actual split.

## Tech stack

| Layer | Technology |
|---|---|
| Client | Expo, React Native, TypeScript, Expo Router |
| API | Node.js, Express, TypeScript |
| Database | MongoDB (Mongoose) |
| Auth | JWT |
| Vision / OCR | Python, OpenCV, NumPy, pytesseract, Tesseract |
| Statistics | R (ggplot2, dplyr) |

## Architecture

```
src/
  app/           Expo Router entry layer and route shell
  components/    UI components, exercise and fidelity flows
  controllers/   Screen orchestration and app-level flow control
  hooks/         Domain-specific controller hooks
  services/      API client and feature service calls
  router/        Session context and navigation state
  localization/  Translations
  styles/        Component and shared styles

packages/        Types and helpers shared between client and server

server/
  src/routes/              auth, avatars, exercises, mediations,
                           participants, statistics, systemUsers,
                           upload-stage
  src/models/              Mongoose models
  src/middleware/          Auth middleware
  src/utils/               JWT, fingerprinting, sequence validation
  src/scripts/             Database seeding
  upload-stage-from-image/ Python CV/OCR parser
  statistical-analysis/    R scripts and generated output
  tests/                   API smoke tests
```

---

## Running locally

### Prerequisites

- Node.js 18+ and npm
- MongoDB (local or an Atlas URI)
- Python 3.13+ with pip
- Tesseract OCR on PATH
- R with `Rscript` on PATH

### Setup

```bash
npm install
cd server && npm install
```

Environment:

```bash
cd server
cp .env.example .env          # Windows: Copy-Item .env.example .env
```

| Variable | Required | Purpose |
|---|---|---|
| `MONGODB_URI` | yes | Mongo connection string |
| `JWT_SECRET` | yes | Token signing secret |
| `PORT` | no | Defaults to 4000 |
| `GROQ_API_KEY` | no | AI-assisted features |
| `PYTHON_CMD` | no | Override if Python isn't auto-discovered |
| `EXPO_PUBLIC_API_BASE_URL` | no | Force the client's API base |

Python parser:

```bash
cd server/upload-stage-from-image
python -m venv .venv
.venv\Scripts\activate         # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
```

R packages (`ggplot2`, `dplyr`) install automatically via the `ensure:r-packages` pre-hook. Manually:

```bash
Rscript -e "install.packages(c('ggplot2','dplyr'), repos='https://cloud.r-project.org')"
```

### Run

Backend first, then the client.

```bash
# Terminal 1
cd server && npm run dev       # http://localhost:4000

# Terminal 2
npm start                      # or: npm run web / android / ios
```

### Commands

| Location | Command | Does |
|---|---|---|
| root | `npm start` / `web` / `android` / `ios` | Launch the Expo client |
| root | `npm run lint` | Lint |
| root | `npm run reset-project` | Reset local project state |
| server | `npm run dev` | Dev server with hot reload |
| server | `npm run build` / `start` | Compile and run |
| server | `npm run seed` | Seed the database |
| server | `npm run test:smoke` | API smoke tests |

## Image parsing

`POST /exercises/upload-from-image` routes uploads through `server/upload-stage-from-image/parse_stage.py`.

```bash
# Parse only
curl -X POST -F "image=@path/to/stage.png" \
  http://localhost:4000/exercises/upload-from-image

# Parse and persist
curl -X POST -F "image=@path/to/stage.png" -F "session=4" -F "step=1" \
  "http://localhost:4000/exercises/upload-from-image?save=true"
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| Parser spawn errors | Check Python is installed; set `PYTHON_CMD` |
| OCR failures | Verify Tesseract runs from the command line |
| Mongo connection errors | Check `MONGODB_URI` and network access |
| R analysis errors | Verify `Rscript`; install `ggplot2` and `dplyr` manually |

## Further documentation

- Backend and API: [`server/README.md`](server/README.md)
- Python stage parser: [`server/upload-stage-from-image/README.md`](server/upload-stage-from-image/README.md)

`.expo/` is machine-local state and is not committed. The project uses Expo Router, though the main app flow is still driven by internal screen-state controllers.
