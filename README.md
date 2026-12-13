# WorkSphere

Multi-tenant AI-powered project management SaaS with real-time Kanban synchronization, deadline notifications, and AI executive project briefs.

## Architecture

```mermaid
flowchart LR
  Client["React + Vite + Tailwind\n(@dnd-kit + socket.io-client)"]
  API["Express + TypeScript\n(JWT + Tenant Middleware + Zod)"]
  Socket["Socket.IO Server\n(project:projectId rooms)"]
  DB[("PostgreSQL\n(Prisma ORM)")]
  LLM["LLM Provider\n(OpenAI / Groq / Gemini)"]

  Client -->|"REST /api/*"| API
  Client <-->|"WebSocket JWT"| Socket
  API --> DB
  API -->|"Broadcast mutations"| Socket
  API -->|"Compact task & activity context"| LLM
```

## Project Structure

- `shared/types.ts` — Shared TypeScript DTOs, request payloads, and Socket.IO event contracts.
- `server/` — Node.js, Express, Prisma (`src/prisma/schema.prisma`), Socket.IO, Zod, and AI summary controller.
- `client/` — React 19, TypeScript, Tailwind CSS v4, `@dnd-kit`, Axios, and `socket.io-client`.

## Setup

### 1. Server

```bash
cd server
cp .env.example .env
# Update DATABASE_URL, JWT_SECRET, and one of OPENAI_API_KEY / GROQ_API_KEY / GEMINI_API_KEY
npm install
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

### 2. Client

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:5173` and proxies `/api` and `/socket.io` to `http://localhost:4000`.
