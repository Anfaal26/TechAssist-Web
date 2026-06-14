# TechAssist KB — Web Edition

A web port of the TechAssist Knowledge Base RAG chatbot (originally a JavaFX desktop app).
Same core idea: register/login, upload documents into a knowledge base, and chat with an
AI assistant that retrieves relevant chunks (via OpenAI embeddings + cosine similarity)
and cites its sources.

## Stack

- **Backend**: Node.js + Express, SQLite via [`@libsql/client`](https://github.com/tursodatabase/libsql-client-ts)
  (local file by default, or a hosted [Turso](https://turso.tech) database for persistent
  production storage), JWT auth, bcrypt password hashing.
- **Frontend**: React + Vite.
- **AI**: OpenAI `text-embedding-3-small` for embeddings, `gpt-4o-mini` (configurable) for chat.

## Requirements

- Node.js **18+**.
- An OpenAI API key.

## Setup

### 1. Backend

```bash
cd server
npm install
cp .env.example .env
```

Edit `.env` and set:
- `OPENAI_API_KEY` — your OpenAI key
- `JWT_SECRET` — any long random string

```bash
npm start
```

Server runs at `http://localhost:5000`. By default it uses a local SQLite file
(`server/data.sqlite`), created automatically on first run.

### 2. Frontend

```bash
cd client
npm install
npm run dev
```

App runs at `http://localhost:5173` (proxies `/api` requests to the backend).

## Usage

1. Register a new account.
2. Upload a `.txt` or `.pdf` document via the sidebar — it gets chunked and embedded.
3. Start a new chat and ask questions about the uploaded content. Responses cite the
   source chunks they were drawn from.

## Notes / what's different from the original JavaFX app

- Passwords are now hashed with bcrypt (the original stored them in plaintext CSV).
- Auth uses JWT instead of an in-memory session object.
- Embeddings/chunks are stored in SQLite instead of a flat JSON file.
- OpenAI calls happen server-side only — the API key is never sent to the browser.
- This is the **core** port (auth + RAG chat + document library). The original's admin
  dashboard, analytics, feedback, multi-language, and export features are not yet ported.

## Deployment (free tier)

### 1. Database — Turso

The backend works against a local SQLite file out of the box, but free hosts like Render
wipe the local disk on every restart/redeploy. For data that persists, use a free
[Turso](https://turso.tech) database:

```bash
# install the Turso CLI, then:
turso auth signup        # or `turso auth login` if you already have an account
turso db create techassist
turso db show techassist --url          # -> TURSO_DATABASE_URL
turso db tokens create techassist       # -> TURSO_AUTH_TOKEN
```

Set both values as environment variables on your backend host. If they're left blank,
the app falls back to the local SQLite file.

### 2. Backend — Render

This repo includes a `render.yaml` Blueprint.

1. Push this repo to GitHub.
2. In the [Render dashboard](https://dashboard.render.com), click **New > Blueprint** and
   select this repo. Render will detect `render.yaml` and create a free web service
   rooted at `server/`.
3. Fill in the environment variables it prompts for: `OPENAI_API_KEY`,
   `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` (`JWT_SECRET` is auto-generated).
4. Once deployed, note the service URL, e.g. `https://techassist-server.onrender.com`.

### 3. Frontend — Vercel

1. In the [Vercel dashboard](https://vercel.com/new), import this repo and set the
   project's **Root Directory** to `client`. Vercel auto-detects the Vite build.
2. Add an environment variable `VITE_API_URL` set to
   `https://<your-render-service>.onrender.com/api`.
3. Deploy. `client/vercel.json` handles SPA routing for `/login`, `/register`, etc.

Render's free tier spins down after inactivity, so the first request after idling may
take ~30s while it wakes up.
