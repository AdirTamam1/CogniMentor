# CogniMentor Architecture Presentation

## Slide 1 - CogniMentor
- Cognitive training platform for board-based reasoning exercises
- Supports exercise authoring, random generation, solving, image-based parsing, and progress tracking
- Tech stack: Expo/React Native, Node.js/Express, Python CV/OCR, MongoDB

Speaker notes:
This project is not only a mobile/web interface for exercises. It is a full pipeline that lets a researcher or instructor create exercises manually, generate them automatically, parse them from screenshots, solve them algorithmically, and store them for later sessions.

## Slide 2 - Problem Statement
- Therapists and researchers need a structured way to manage visual-spatial exercises
- Manual exercise creation is slow and inconsistent
- Solving uploaded exercise screenshots requires image understanding and rule inference
- The system must support both regular app usage and research-oriented data collection

Speaker notes:
The main problem is operational: how to turn a paper-like exercise workflow into a digital platform that is editable, solvable, and measurable.

## Slide 3 - Solution Overview
- Frontend application for participants and researchers
- Backend API for persistence, orchestration, and random exercise generation
- Python image parser for board recognition and JSON extraction
- Rule engine and solver for validating or predicting board sequences
- MongoDB for flexible storage of exercises, users, sessions, and statistics

Speaker notes:
The architecture is hybrid. The UI and business flow live in TypeScript, while the computer-vision pipeline is isolated in Python because that is the right tool for OCR and image processing.

## Slide 4 - High-Level System Architecture
- Presentation layer: Expo React Native app
- Application/API layer: Express server with route-based modules
- Vision layer: Python parser invoked from the server
- Data layer: MongoDB with Mongoose models

Text diagram:
```text
User / Researcher
       |
       v
Expo App (React Native / Web)
       |
       v
Express API Server
   |        |        \
   |        |         \ 
   v        v          v
MongoDB   Rule Engine   Python Image Parser
                        + OCR / board extraction
```

Speaker notes:
The most important design choice is the separation of concerns. The app handles interaction, the API coordinates workflows, the parser handles vision, and MongoDB stores the results.

## Slide 5 - Frontend Architecture
- Main authoring and solving UI is centered in `components/AddExercise.tsx`
- Supports manual board editing, random generation, image upload, and automatic solving
- Service layer in `services/exerciseService.ts` isolates API communication
- Screen orchestration lives in `controllers/AppRootController.tsx` and participant/researcher screen controllers

Code references:
- `components/AddExercise.tsx`
- `services/exerciseService.ts`
- `controllers/AppRootController.tsx`

Speaker notes:
The frontend is more than a view layer. It contains the interactive exercise editor and a local solver path used to infer rules from the first three boards.

## Slide 6 - Backend/API Architecture
- Express app composes domain routes in `server/src/app.ts`
- Server startup and Mongo connection handled in `server/src/index.ts`
- Main API domains:
  - authentication
  - exercises
  - image upload and parsing
  - participants
  - mediations
  - statistics
  - system users

Code references:
- `server/src/app.ts`
- `server/src/index.ts`
- `server/src/routes/exercises.ts`
- `server/src/routes/upload-stage.ts`

Speaker notes:
The backend is route-oriented and keeps the API surface modular. This makes it easier to separate exercise logic from participant management and analytics.

## Slide 7 - Exercise Generation and Solver Logic
- Random generation endpoint: `POST /exercises/generate`
- Generation is constrained to at most 2 rules per exercise
- Supported rule families now include:
  - cell rotation
  - slot rotation
  - move between cells
  - color cycle
  - add block in a cell
  - remove block from a cell
  - size increase / decrease
- Shared validation engine applies operations board-by-board to verify sequence correctness

Code references:
- `server/src/routes/exercises.ts`
- `server/src/utils/exerciseSequenceValidation.ts`
- `components/AddExercise.tsx`

Speaker notes:
This is one of the core architectural ideas in the project: generation and solving are based on the same rule vocabulary, so the system stays internally consistent.

## Slide 8 - Image Parsing Pipeline
- Upload endpoint receives PNG exercise images
- Server stores upload temporarily and spawns Python parser
- Python parser performs:
  - preprocessing
  - board detection
  - warping / normalization
  - OCR of exercise labels
  - canonical layout override for known PDF tutorial examples
  - JSON conversion into board/cell/slot/color/size structure
- Debug mode saves intermediate images for explainability

Code references:
- `server/src/routes/upload-stage.ts`
- `server/upload-stage-from-image/parse_stage.py`

Speaker notes:
The parser is the most specialized part of the system. It bridges screenshots and structured data. For known labeled tutorial pages, it uses label OCR plus canonical layouts to improve reliability.

## Slide 9 - OCR and Board Recognition Strategy
- Tesseract is resolved dynamically by the parser
- `detect_exercise_label()` recognizes labels such as `EXAMPLE1`, `SQ12A`, `TRNS6B`
- `LABEL_LAYOUT_PATTERNS` and size patterns map known tutorial pages to deterministic JSON
- Generic computer-vision fallback remains available for non-canonical cases
- Debug outputs include label crops, board masks, board vertices, and warped board views

Code references:
- `server/upload-stage-from-image/parse_stage.py`

Speaker notes:
This hybrid approach was chosen because fully generic recognition of tiny printed blocks is harder and less reliable than exploiting the stable structure of the known tutorial PDFs.

## Slide 10 - Data Model and Persistence
- Exercises stored with:
  - `id`
  - `session`
  - `step`
  - `rules`
  - `boards`
  - `targetBoard`
  - `patternLogic`
  - `fingerprint`
- Flexible schemas make MongoDB a good fit for heterogeneous exercise shapes
- Additional collections support participants, statistics, FWI exercises, system users, and mediation sessions

Code references:
- `server/src/models/Exercise.ts`
- `server/src/models/Participant.ts`
- `server/src/models/Statistic.ts`
- `server/src/models/FWIExercise.ts`

Speaker notes:
MongoDB was chosen because the project exchanges mostly JSON-like board structures. That minimizes impedance mismatch between frontend state, API payloads, and stored data.

## Slide 11 - Main Data Flows
- Flow 1: Manual authoring
  - Researcher edits boards in the app
  - App saves exercise to backend
  - Backend stores exercise in MongoDB
- Flow 2: Random generation
  - App calls `/exercises/generate`
  - Backend samples rules, validates sequence, returns exercise JSON
- Flow 3: Image upload
  - App uploads PNG
  - Backend invokes Python parser
  - Parser returns structured boards
  - App loads parsed exercise into editor

Text diagram:
```text
Upload PNG -> Express route -> Python parser -> Parsed JSON -> Frontend editor
Generate -> Express rule engine -> Validated exercise JSON -> Frontend editor
Save -> Express -> MongoDB
```

Speaker notes:
These flows show that the system supports both human-authored and machine-assisted creation paths.

## Slide 12 - Engineering Decisions and Trade-offs
- Why Python for parsing:
  - strong ecosystem for CV and OCR
  - easier image experimentation than pure TypeScript
- Why TypeScript for app and API:
  - shared data shapes
  - faster iteration for UI and route logic
- Why hybrid OCR approach:
  - deterministic for known PDF examples
  - fallback heuristics for future cases
- Why shared rule engine:
  - prevents mismatch between generation and solving

Speaker notes:
The architecture is pragmatic rather than purely theoretical. Each part uses the tool that reduces risk for that specific problem.

## Slide 13 - Validation and Testing
- TypeScript was validated on both frontend and backend with `tsc --noEmit`
- Parser includes debug image generation for explainability
- Sequence generation is checked by `validateSequenceFromPattern()`
- Known PDF-based screenshots were curated into a safe demo set
- Debug outputs make it easier to justify parser decisions during demonstration

Speaker notes:
Testing in this project is partly formal and partly explainability-driven. Because image parsing is hard to unit test exhaustively, visual debug outputs are important.

## Slide 14 - Limitations and Future Work
- Generic image recognition is still less robust than canonical labeled screenshots
- Solver search is broader now, but still heuristic rather than exhaustive over all possible transformations
- More benchmark cases are needed for systematic parser evaluation
- Future improvements:
  - stronger generalized board recognition
  - richer rule grammar
  - automated regression suite for parser outputs
  - presentation/export features for researchers

Speaker notes:
This slide is important academically. It shows that the architecture is functional and defensible, while also acknowledging where the system is still prototype-level.

## Slide 15 - Summary
- CogniMentor combines interactive exercise authoring, automatic generation, solving, and image parsing
- The architecture integrates Expo, Express, Python OCR/CV, and MongoDB
- The strongest architectural value is the shared representation of exercises as structured board JSON
- The project demonstrates a full-stack, multi-language system built around a real cognitive-training workflow

Speaker notes:
The main contribution is not one isolated algorithm. It is the integration of UI, rule logic, parsing, persistence, and research workflows into one coherent platform.
