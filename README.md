# CogniMentor

CogniMentor is a full-stack cognitive training platform for board-based reasoning exercises.

The project includes:

- An Expo (React Native based) client for participants and researchers
- A Node.js/Express API server with MongoDB persistence
- A Python image parser that converts PNG stage images into structured exercise JSON
- Exercise generation, solving support, mediation/fidelity flows, and research statistics

## What The Project Does

- Lets researchers create and manage participants, system users, and exercises
- Runs participant sessions (demo/training/mediated) and tracks progress
- Supports FWI-Heb and intervention fidelity-related workflows
- Generates exercises and provides hint/solver endpoints
- Parses uploaded stage images using Python CV/OCR and can save results to MongoDB
- Produces statistical outputs and plots (R-based server pipeline)

## Tech Stack

- Frontend: Expo, React Native, TypeScript
- Backend: Node.js, Express, TypeScript
- Database: MongoDB
- Vision/OCR: Python, OpenCV, NumPy, pytesseract, Tesseract OCR
- Statistics: R (`ggplot2`, `dplyr`)

## Prerequisites

Install the following before running locally:

1. Node.js 18+ and npm
2. MongoDB (local or Atlas URI)
3. Python 3.13+ with pip
4. Tesseract OCR executable available in PATH
5. R (with `Rscript` available in PATH)

### R packages

The project auto-checks/installs required R packages on start via scripts:

- `ggplot2`
- `dplyr`

If automatic install is skipped or fails, run manually:

```bash
Rscript -e "install.packages(c('ggplot2','dplyr'), repos='https://cloud.r-project.org')"
```

### Python parser dependencies

From the project root:

```bash
cd server/upload-stage-from-image
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS/Linux
# source .venv/bin/activate
pip install -r requirements.txt
```

## Environment Configuration

Create server environment file:

```bash
cd server
# macOS/Linux
cp .env.example .env
# Windows PowerShell
Copy-Item .env.example .env
```

Set at least:

- `MONGODB_URI` - Mongo connection string
- `JWT_SECRET` - token signing secret
- `PORT` (optional, default `4000`)
- `GROQ_API_KEY` (optional, for AI-related features)

Optional parser override:

- `PYTHON_CMD` (for example `python` or `python3`) if your Python executable is not discovered correctly.

Frontend API base URL:

- By default the app resolves API base automatically.
- You can force it with `EXPO_PUBLIC_API_BASE_URL`.

Example:

```bash
EXPO_PUBLIC_API_BASE_URL=http://localhost:4000
```

## Installation

Install dependencies for both app and server:

```bash
# project root
npm install

# server
cd server
npm install
```

## How To Run (Development)

Run the backend first, then the Expo client.

### 1) Start backend API

```bash
cd server
npm run dev
```

Expected server URL: `http://localhost:4000`

### 2) Start frontend app

In a new terminal:

```bash
# from project root
npm start
```

You can also use:

```bash
npm run web
npm run android
npm run ios
```

## Useful Commands

From root:

```bash
npm run lint
npm run ensure:r-packages
npm run reset-project
```

From `server`:

```bash
npm run dev
npm run build
npm run start
npm run seed
npm run test:smoke
```

## Image Parsing Flow

The upload endpoint uses the Python parser at `server/upload-stage-from-image/parse_stage.py`.

Endpoint:

- `POST /exercises/upload-from-image`

Example (while server is running):

```bash
curl -X POST -F "image=@path/to/stage.png" http://localhost:4000/exercises/upload-from-image
```

To persist parsed stage to DB:

```bash
curl -X POST \
  -F "image=@path/to/stage.png" \
  -F "session=4" \
  -F "step=1" \
  "http://localhost:4000/exercises/upload-from-image?save=true"
```

## Troubleshooting

- Parser spawn errors: ensure Python is installed and set `PYTHON_CMD` if needed.
- OCR issues: ensure Tesseract is installed and accessible from command line.
- Mongo errors: verify `MONGODB_URI` and network access.
- R analysis errors: verify `Rscript` command and install `ggplot2`, `dplyr` manually.

## Notes

- `.expo/` is machine-local state and should not be committed.
- The project includes Expo Router setup, but major app flow is still managed by internal screen state controllers.

## Documentation Map

Use these documents to navigate the codebase quickly:

- Root overview and run instructions: `README.md`
- Backend/API details: `server/README.md`
- Python stage parser details: `server/upload-stage-from-image/README.md`

## Codebase Structure (High Level)

- `app/`: Expo Router entry layer and route shell
- `components/`: UI components and exercise/fidelity flows
- `controllers/`: screen orchestration and app-level flow control
- `hooks/`: domain-specific controller hooks
- `services/`: API client and feature service calls
- `server/src/routes/`: backend route modules by domain
- `server/src/models/`: MongoDB models
- `server/statistical-analysis/`: R scripts and generated analysis outputs
- `server/upload-stage-from-image/`: Python CV/OCR parser
