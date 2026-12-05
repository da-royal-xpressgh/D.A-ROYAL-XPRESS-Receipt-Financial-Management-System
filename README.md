# D.A ROYAL XPRESS – Enterprise Receipt & Financial Management System

**Organization:** D.A ROYAL XPRESS  
**Maintainer:** Amponsah Dennis, MIT (`amponsahd9@gmail.com`)  
**Target GitHub Repository:** `https://github.com/da-royal-xpressgh/D.A-ROYAL-XPRESS-Receipt-Financial-Management-System` (`main`)  
**Target Supabase Region:** West EU (Ireland) — Project `D.A-ROYAL-...-Financial-Management-System`

---

## Architecture Overview

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS + Progressive Web App (`public/manifest.json`, `dist/sw.js`, `.well-known/assetlinks.json`).
- **Backend API:** Node.js + Express (`server.ts`) with dual-mode repository layer (`server/db.ts`):
  - **PostgreSQL / Supabase Mode** (`PostgresRepository`): Active automatically when `DATABASE_URL` is configured. Enforces transactional ACID commits, row-level locking (`SELECT ... FOR UPDATE`) for collision-free sequential receipt numbering, Supabase Auth JWT verification (`server/supabase.ts`), and Supabase Storage uploads (`company-assets`, `staff-avatars`, `receipt-attachments`, `financial-documents`).
  - **Local JSON Fallback Mode** (`JsonFileRepository`): Preserves full operational continuity against `data/darx_db.json` when database credentials are not yet present in the container.
- **Database Schema & Migrations (`supabase/migrations/`):**
  - `20261205000001_initial_schema.sql`: 20 normalized PostgreSQL tables + `darx_migration_history` + `set_updated_at()` triggers.
  - `20261205000002_rls_and_security.sql`: Helper functions (`current_profile_id()`, `current_staff_role()`, `has_permission()`), Row Level Security (RLS) enabled across all tables, and role-scoped policies.
  - `20261205000003_storage_buckets.sql`: Private/public bucket definitions and `storage.objects` RLS policies.
  - `20261205000004_seed_defaults.sql`: Default currencies, exchange rates, singleton `company_settings`, and 15 built-in system roles.

---

## Required Environment Variables

Configure these in **AI Studio Secrets** (or `.env` locally — never commit `.env` to Git):

| Variable | Visibility | Purpose |
|---|---|---|
| `SUPABASE_URL` | Public / Server | Supabase Project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_ANON_KEY` (or `SUPABASE_PUBLISHABLE_KEY`) | Public / Server | Supabase publishable client key (served via `/api/config/public`) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server Only** | Admin Auth verification, staff provisioning & private Storage signed URLs |
| `DATABASE_URL` | **Server Only** | PostgreSQL connection string for `pg` pool & SQL migrations |
| `GEMINI_API_KEY` | **Server Only** | Server-side AI assistant proxy (`/api/ai/chat`) |
| `APP_URL` | Public / Server | Hosted application URL |
| `GITHUB_TOKEN` | **CI / Local Only** | Optional personal access token for pushing commits from CLI |

---

## Quick Start & Migration Commands

```bash
# 1. Install dependencies
npm install

# 2. Run local development server (port 3000)
npm run dev

# 3. Run SQL migrations & idempotent data import from data/darx_db.json
npm run migrate:supabase

# 4. Type-check and build production bundle
npm run lint
npm run build

# 5. Run 40-case API & workflow QA suite (requires dev server on port 3000)
node qa_test_suite.mjs
```

See `docs/DEPLOYMENT_AND_BACKUP.md` for full Supabase Dashboard, GitHub repository linking, backup/restore, and PWABuilder packaging instructions.
