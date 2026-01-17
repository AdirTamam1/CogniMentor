# Cognimentor server (minimal scaffold)

This folder contains a minimal Express + TypeScript + Mongoose scaffold.

Quick start (inside `server`):

```bash
npm install
cp .env.example .env
# edit .env to set MONGODB_URI
npm run dev
```

By default the server exposes a simple auth endpoint:
- `POST /auth/login` — accepts `{ id, password }` and returns user data (no frontend wiring yet).
