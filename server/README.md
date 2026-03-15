# CogniMentor Server

Express + TypeScript API for the CogniMentor platform.

This service handles authentication, participant/system-user management,
exercise CRUD and generation, mediation state, image parsing orchestration,
and research/statistics endpoints backed by MongoDB.

## Prerequisites

1. Node.js 18+
2. npm
3. MongoDB (Atlas or local)
4. R with Rscript in PATH (for statistics analysis)
5. Python 3.13+ (for image parsing endpoint)

## Setup

From the `server` directory:

```bash
npm install

# macOS/Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Set values in `.env`:

- `MONGODB_URI` (required)
- `JWT_SECRET` (recommended)
- `PORT` (optional, default: `4000`)
- `GROQ_API_KEY` (required for `/exercises/hint`)

Optional:

- `PYTHON_CMD` to override Python executable used by image parser route.

## Run

```bash
npm run dev
```

Server starts on `http://localhost:4000` by default.

Production build:

```bash
npm run build
npm run start
```

## Scripts

- `npm run dev` - start with hot reload
- `npm run build` - compile TypeScript
- `npm run start` - run compiled server
- `npm run seed` - run seed script
- `npm run test:smoke` - smoke API checks
- `npm run ensure:r-packages` - install/check R dependencies (`ggplot2`, `dplyr`)

## API Surface Overview

Base routes are registered in `src/app.ts`.

### Public routes

- `POST /auth/login`
- `GET /avatars`
- `POST /exercises/hint`
- `POST /exercises/generate`
- `POST /exercises`
- `PUT /exercises/session/:session/step/:step`
- `GET /exercises/session-step-pairs`
- `GET /exercises/session/:session/step/:step`
- `GET /exercises/fwi`
- `POST /exercises/upload-from-image`
- `GET /statistics/mongo/collections`
- `POST /statistics/mongo/upload-json`
- `POST /statistics/emotion-gauge`
- `POST /statistics/fwiheb`
- `POST /statistics/fwiheb/session-summary`
- `POST /statistics`

### Auth-protected routes (Bearer token)

- `GET /auth/me`
- `PATCH /auth/last-subgroup`
- All `/participants/*`
- All `/systemUsers/*`
- All `/mediations/*`
- `GET /statistics/researcher-dashboard`
- `POST /statistics/mongo/sql`
- `GET /statistics/mongo/export/:collectionName`
- `POST /statistics/fidelity-intervention`

## Authentication

- Login returns `{ token, user }`.
- Send token as `Authorization: Bearer <token>`.
- Token payload is resolved to `systemUsers` first, then fallback `users`.

## Image Parsing Integration

`POST /exercises/upload-from-image` invokes Python parser:

- Script path: `upload-stage-from-image/parse_stage.py`
- Input: multipart form field `image` (PNG)
- Optional query `?save=true` to persist parsed result
- Optional form fields for save mode: `session`, `step`

See parser docs in `upload-stage-from-image/README.md`.

## Statistics And R Pipeline

Statistics endpoints can trigger/consume R analysis artifacts under:

- `statistical-analysis/run-analysis.R`
- `statistical-analysis/output/*`

If `Rscript` is missing or required packages are absent, analysis-related flows
may fail. Run `npm run ensure:r-packages` to prepare dependencies.

## Common Issues

- `MongoDB connection failed`: verify `MONGODB_URI`.
- `missing token` or `invalid token`: call `/auth/login` and send Bearer token.
- `GROQ_API_KEY is not configured`: set API key for hint generation.
- `Failed to spawn Python process`: install Python and set `PYTHON_CMD` if needed.
- `R analysis failed`: ensure Rscript is available and packages are installed.
