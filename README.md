<div align="center">

<img src="docs/cadify-floorplan-workspace.png" alt="Cadify 2D CAD Studio" width="100%" />

# Cadify

**Precision 2D CAD Studio for Architectural Floorplans & Electronics Enclosures**

*Parse ISO `.step` / `.dxf` / `.svg` geometry, project hand sketches or product photos into dimension-calibrated 2D orthographic drawings with Gemini AI, and export standard CAD & technical deliverables.*

<p>
  <img src="https://img.shields.io/badge/TypeScript-7.0-2A2118?style=for-the-badge&logo=typescript&logoColor=E8D5B7" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-19-2A2118?style=for-the-badge&logo=react&logoColor=E8D5B7" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-2A2118?style=for-the-badge&logo=vite&logoColor=E8D5B7" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Express-4.21-2A2118?style=for-the-badge&logo=express&logoColor=E8D5B7" alt="Express" />
  <img src="https://img.shields.io/badge/PostgreSQL-Drizzle_ORM-2A2118?style=for-the-badge&logo=postgresql&logoColor=E8D5B7" alt="PostgreSQL + Drizzle ORM" />
  <img src="https://img.shields.io/badge/RustFS-S3_Object_Store-2A2118?style=for-the-badge&logo=amazons3&logoColor=E8D5B7" alt="RustFS S3" />
  <img src="https://img.shields.io/badge/Gemini_AI-Vision_%26_Tools-E8D5B7?style=for-the-badge&logo=googlegemini&logoColor=2A2118" alt="Gemini AI" />
  <img src="https://img.shields.io/badge/CAD-STEP_%7C_DXF_%7C_SVG_%7C_PNG-E8D5B7?style=for-the-badge" alt="CAD Formats" />
</p>

</div>

---

## Overview

**Cadify** is a full-stack, production-grade 2D CAD studio designed around two core engineering domains:

- **Architectural Floorplans (`cm` / `m`)**: Wall networks, swing doors, rooms, furniture/fixture schedules, material swatches, and live area/dimension callouts.
- **Electronics Enclosures (`mm` / `in`)**: Multi-view orthographic projections (`Top XY`, `Front XZ`, `Side YZ`), PCB carriers, M3 mounting standoffs, USB-C / RJ45 / HDMI / DC barrel cutouts, vent grilles, and tolerance metadata.

Beyond manual drafting, Cadify pairs deterministic **ISO 10303-21 `.step`**, **AutoCAD `.dxf`**, and **`.svg`** parsers with **Gemini Vision & Function-Calling Agentic Copilot** to convert hand sketches or product photos into editable CAD geometry—complete with interactive **Q&A calibration** when dimensions or tolerances are missing.

---

## App Screenshots

### 1. Architectural Floorplan & Electronics Enclosure Workspaces

<table>
  <tr>
    <td width="50%">
      <img src="docs/cadify-floorplan-workspace.png" alt="Cadify Floorplan Workspace" />
      <p align="center"><sub><b>Floorplan Studio</b> — Floating element catalog, vector SVG canvas, and Modify/Style/Metadata inspector.</sub></p>
    </td>
    <td width="50%">
      <img src="docs/cadify-enclosure-workspace.png" alt="Cadify Electronics Enclosure Workspace" />
      <p align="center"><sub><b>Electronics Enclosure</b> — Synchronized Top/Front/Side orthographic views with PCB, I/O cutouts, and CNC tolerances.</sub></p>
    </td>
  </tr>
</table>

### 2. AI Vision Projection, Agentic Copilot, CAD Export & Authentication

<table>
  <tr>
    <td width="33.3%">
      <img src="docs/cadify-ai-copilot.png" alt="Cadify AI Vision & Agentic Copilot" />
      <p align="center"><sub><b>CAD Import & AI Copilot</b> — Upload <code>.step</code>/<code>.dxf</code> or sketch photos with dimension calibration and Q&amp;A.</sub></p>
    </td>
    <td width="33.3%">
      <img src="docs/cadify-export-modal.png" alt="Cadify Export Modal" />
      <p align="center"><sub><b>Standard CAD &amp; Image Export</b> — Export AutoCAD DXF, ISO STEP AP214, Vector SVG, and High-Res PNG to RustFS.</sub></p>
    </td>
    <td width="33.3%">
      <img src="docs/cadify-auth.png" alt="Cadify Workspace Authentication" />
      <p align="center"><sub><b>Workspace Authentication</b> — Standalone <code>scrypt</code> + HMAC-SHA256 session auth backed by PostgreSQL.</sub></p>
    </td>
  </tr>
</table>

---

## Project Structure

```text
cadify/
├── .env.example                    # Environment template (Gemini, Postgres, RustFS, Session)
├── .gitignore                      # Ignores build artifacts, runtime data, and local AI Studio assets
├── index.html                      # HTML entry & typography (Plus Jakarta Sans, JetBrains Mono)
├── metadata.json                   # Runtime capability metadata
├── package.json                    # Scripts & dependencies
├── server.ts                       # Express API server + Vite SSR/dev middleware (port 3000)
├── tsconfig.json                   # TypeScript configuration
├── vite.config.ts                  # Vite + Tailwind v4 configuration
├── docs/                           # Documentation screenshots & media assets
│   ├── cadify-auth.png
│   ├── cadify-floorplan-workspace.png
│   ├── cadify-enclosure-workspace.png
│   ├── cadify-ai-copilot.png
│   └── cadify-export-modal.png
└── src/
    ├── main.tsx                    # React DOM entry
    ├── App.tsx                     # Root CAD workspace state, undo/redo, debounced sync
    ├── index.css                   # Tailwind v4 & Cadify cream theme tokens
    ├── types/
    │   └── cad.ts                  # Shared CadDocument, CadEntity, CadLayer & AI Q&A contracts
    ├── assets/images/              # Local texture & avatar assets
    ├── components/
    │   ├── AuthScreen.tsx          # Account registration & sign-in UI
    │   ├── CadCanvas.tsx           # Interactive pan/zoom SVG 2D CAD canvas + resize/drag/measure
    │   ├── CadElementGlyphs.tsx    # Domain catalogs (20 floorplan + 12 enclosure symbols)
    │   ├── LeftSidebar.tsx         # Layers, Elements, Textures, STEP/DXF & AI Vision, Schedules
    │   ├── RightPanel.tsx          # Modify/Style/Metadata inspector, AI Copilot & Q&A, Snapshots
    │   ├── ExportModal.tsx         # DXF / STEP / SVG / PNG export + RustFS download history
    │   └── ProjectModal.tsx        # Multi-project switcher & domain template creator
    ├── db/
    │   ├── drizzle.config.ts       # Drizzle Kit PostgreSQL migration config
    │   ├── index.ts                # Dual-driver Postgres pool (node-postgres / persistent PGlite)
    │   └── schema.ts               # Drizzle tables: users, projects, project_files, project_messages, project_snapshots
    └── lib/
        ├── auth.ts                 # scrypt password hashing, HMAC tokens & Partitioned cookies
        ├── geminiCad.ts            # @google/genai vision projection & function-calling CAD agent
        ├── rustfs.ts               # S3-compatible RustFS client with path-confined local vault fallback
        └── cad/
            ├── stepParser.ts       # ISO 10303-21 ASCII STEP 3D-to-2D orthographic projection parser
            ├── dxfParser.ts        # AutoCAD DXF entity & unit parser
            ├── svgParser.ts        # Vector SVG shape/path importer
            ├── exporters.ts        # R2000 DXF, ISO STEP AP214, and layered SVG exporters
            └── templates.ts        # Starter documents ("My Home" & "IoT Aluminum Enclosure")
```

---

## Apps System Architecture

```mermaid
flowchart TB
    subgraph Client ["Browser Client (React 19 + Vite)"]
        UI["Cadify Workspace UI<br/>(LeftSidebar · CadCanvas · RightPanel)"]
        PNG["Client High-Res PNG<br/>SVG-to-Canvas Rasterizer"]
        UI --> PNG
    end

    subgraph Server ["Node.js Full-Stack Server (Express · server.ts :3000)"]
        AUTH["Auth & Security Middleware<br/>(scrypt · HMAC-SHA256 · CSRF Origin Check)"]
        CAD["Deterministic CAD Engine<br/>(STEP / DXF / SVG Parsers & Exporters)"]
        AI["Gemini AI Engine (@google/genai)<br/>(Sketch/Photo Projection · Agentic Tool Calls · Q&A)"]
    end

    subgraph Storage ["Persistence & Object Storage"]
        PG["PostgreSQL + Drizzle ORM<br/>(users · projects · project_files · messages · snapshots)"]
        RFS["RustFS S3 Object Vault<br/>(@aws-sdk/client-s3 · CAD sources & exports)"]
    end

    UI <-->|"REST JSON + Multipart Upload<br/>(Bearer / HttpOnly Cookie)"| AUTH
    AUTH --> CAD
    AUTH --> AI
    CAD <--> PG
    CAD <--> RFS
    AI <-->|"Reads & Mutates CadDocument JSON"| PG
```

### Core Architectural Flows

1. **Authentication & Isolation (`src/lib/auth.ts`)**:
   - Password hashing uses Node `crypto.scrypt` with per-user random salts and timing-safe verification.
   - Sessions issue HMAC-SHA256 signed tokens delivered both via `Bearer` header and `HttpOnly; Secure; SameSite=None; Partitioned` cookies (`cadify_session`).
2. **Deterministic CAD Pipeline (`src/lib/cad/*`)**:
   - **Import**: Parses real STEP (`CARTESIAN_POINT`, `EDGE_CURVE`, `POLYLINE`, `CIRCLE`), DXF (`$INSUNITS`, `LINE`, `LWPOLYLINE`, `POLYLINE`, `CIRCLE`, `TEXT`/`MTEXT`), and SVG (`rect`, `circle`, `line`, `path`) into normalized `CadDocument` entities across `top`, `front`, and `side` views.
   - **Export**: Serializes live `CadDocument` trees into valid AutoCAD R2000 DXF, ISO 10303-21 STEP AP214, standard/blueprint layered SVG, and client-rasterized `1600×1100` PNG archives.
3. **AI Vision & Agentic CAD Copilot (`src/lib/geminiCad.ts`)**:
   - **Image-to-2D Projection**: Sends uploaded hand sketches or product photos + known user dimensions (`width`, `depth`, `height`, `wallThickness`) to Gemini multimodal structured JSON output, returning calibrated `CadEntity` geometry and follow-up `AiQuestion[]` prompts for incomplete specs.
   - **Agentic Editing**: Executes multi-turn `@google/genai` function calls (`add_cad_entities`, `update_cad_entity`, `delete_cad_entity`, `set_overall_dimensions`, `ask_clarification_questions`) directly against the active project document.
   - **OpenAI-Compatible Fallback**: Automatically fails over to any OpenAI-compatible `/chat/completions` endpoint (`AI_BASE_URL`, `AI_SECRET`, `AI_MODEL`) with full multimodal vision and tool-calling parity if Gemini is unavailable or rate-limited.
4. **PostgreSQL + RustFS Persistence (`src/db/*`, `src/lib/rustfs.ts`)**:
   - **Database**: Connects via `node-postgres` (`pg.Pool`) using split credentials (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL`) or `DATABASE_URL`, and falls back seamlessly to persistent embedded `@electric-sql/pglite` (`./data/pgdata`) when external DB credentials are omitted.
   - **Object Storage**: Streams all uploaded CAD inputs, reference images, and generated exports to RustFS via S3-compatible `@aws-sdk/client-s3` (`forcePathStyle: true`), with a path-traversal-safe local object store fallback (`./data/rustfs-objects`) when RustFS credentials are omitted.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19, TypeScript 7, Tailwind CSS v4, Lucide Icons, Motion | Vector CAD workspace, inspector panels, modals, responsive UI |
| **Build & Bundling** | Vite 8, `@tailwindcss/vite`, `tsx`, `esbuild` | Fast SPA bundling & TypeScript server execution |
| **Backend API** | Node.js, Express 4, Multer, Cookie-Parser | REST endpoints, multipart CAD/image ingestion, Vite middleware |
| **AI & Vision** | `@google/genai` (`gemini-4-hydrogen`) + OpenAI-Compatible Fallback | Multimodal sketch/photo projection, tool calling, Q&A calibration, automatic failover (`AI_BASE_URL`) |
| **Database & ORM** | PostgreSQL (`pg`), `@electric-sql/pglite`, Drizzle ORM, Drizzle Kit | Relational user/project/snapshot/message/file metadata persistence |
| **Object Storage** | RustFS (`@aws-sdk/client-s3`) | S3-compatible storage for `.step`, `.dxf`, `.svg`, `.png`, and reference images |
| **CAD Formats** | ISO 10303-21 STEP, AutoCAD DXF R2000, SVG, PNG | Bi-directional engineering CAD exchange & visual deliverables |

---

## How to Build

### 1. Prerequisites

- **Node.js** `>= 20.x`
- **npm** (or `bun` / `pnpm`)
- Optional for external infrastructure: **PostgreSQL 15+** and a **RustFS** S3-compatible endpoint
- **Gemini API Key** (`GEMINI_API_KEY`) and/or an **OpenAI-Compatible Endpoint** (`AI_BASE_URL`, `AI_SECRET`, `AI_MODEL`) for AI Vision projection and Agentic CAD Copilot

### 2. Configure Environment

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

Key environment variables:

```env
# Primary AI provider
GEMINI_API_KEY="your_gemini_api_key"

# OpenAI-Compatible Fallback (auto-used when Gemini is unavailable)
AI_BASE_URL="https://api.openai.com/v1"
AI_SECRET="your_openai_compatible_api_key"
AI_MODEL="gpt-4o"

APP_URL="http://localhost:3000"

# External PostgreSQL (leave DB_HOST empty to use persistent PGlite in ./data/pgdata)
DB_HOST=localhost
DB_PORT=5432
DB_NAME=cadify
DB_USER=postgres
DB_PASSWORD=your_db_password
DB_SSL=false

# RustFS S3-Compatible Storage (leave empty to use ./data/rustfs-objects)
RUSTFS_ENDPOINT="http://127.0.0.1:9000"
RUSTFS_ACCESS_KEY="your_rustfs_access_key"
RUSTFS_SECRET_KEY="your_rustfs_secret_key"
RUSTFS_BUCKET="cadify-cad"
RUSTFS_REGION="us-east-1"

# Production session signing key
SESSION_SECRET="replace-with-a-long-random-hex-secret"
```

### 3. Install, Typecheck, and Build

```bash
# Install all dependencies
npm install

# Run TypeScript static verification
npm run lint

# Sync Drizzle schema (when targeting an external PostgreSQL database)
npx drizzle-kit push --config=src/db/drizzle.config.ts

# Build frontend production bundle into dist/
npm run build
```

### 4. Run Locally

```bash
# Development mode (Express API + Vite HMR-ready middleware on port 3000)
npm run dev

# Production mode (serves built dist/ bundle via Express on port 3000)
NODE_ENV=production npm start
```

---

## How to Deploy

Cadify runs as a unified full-stack Node.js service on port **3000** (`server.ts` serves both `/api/*` endpoints and the compiled Vite SPA from `dist/`).

### Option A: Cloud Run / Container Deployment (Recommended)

1. Build the production frontend bundle (`npm run build`).
2. Set production secrets in your hosting environment:
   - `NODE_ENV=production`
   - `GEMINI_API_KEY` (primary) and optionally `AI_BASE_URL`, `AI_SECRET`, `AI_MODEL` (OpenAI-compatible fallback)
   - `SESSION_SECRET` (strong 32+ byte random secret)
   - `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL` pointing to managed PostgreSQL (e.g. Cloud SQL / RDS / Neon)
   - `RUSTFS_ENDPOINT`, `RUSTFS_ACCESS_KEY`, `RUSTFS_SECRET_KEY`, `RUSTFS_BUCKET`, `RUSTFS_REGION` pointing to your RustFS cluster
   - `APP_URL` set to your public HTTPS domain (required for CORS/origin checks and secure cookies)
3. Start the server with:

```bash
npm run build && NODE_ENV=production npm start
```

### Option B: Docker Compose (App + PostgreSQL + RustFS)

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: cadify
      POSTGRES_PASSWORD: cadify_secret_password
      POSTGRES_DB: cadify
    volumes:
      - pg_data:/var/lib/postgresql/data

  rustfs:
    image: rustfs/rustfs:latest
    ports:
      - "9000:9000"
      - "9001:9001"
    volumes:
      - rustfs_data:/data

  cadify:
    build: .
    ports:
      - "3000:3000"
    environment:
      NODE_ENV: production
      PORT: 3000
      APP_URL: https://cadify.yourdomain.com
      GEMINI_API_KEY: ${GEMINI_API_KEY}
      AI_BASE_URL: ${AI_BASE_URL}
      AI_SECRET: ${AI_SECRET}
      AI_MODEL: ${AI_MODEL}
      SESSION_SECRET: ${SESSION_SECRET}
      DB_HOST: postgres
      DB_PORT: 5432
      DB_NAME: cadify
      DB_USER: cadify
      DB_PASSWORD: cadify_secret_password
      DB_SSL: "false"
      RUSTFS_ENDPOINT: http://rustfs:9000
      RUSTFS_ACCESS_KEY: ${RUSTFS_ACCESS_KEY}
      RUSTFS_SECRET_KEY: ${RUSTFS_SECRET_KEY}
      RUSTFS_BUCKET: cadify-cad
      RUSTFS_REGION: us-east-1
    depends_on:
      - postgres
      - rustfs

volumes:
  pg_data:
  rustfs_data:
```

> **Security Checklist Before Going Live**: Always set a persistent `SESSION_SECRET`, provision TLS termination (`https://`) in front of port `3000` so `Secure; SameSite=None; Partitioned` session cookies remain valid across browsers, and run `npx drizzle-kit push --config=src/db/drizzle.config.ts` against your production PostgreSQL instance.
