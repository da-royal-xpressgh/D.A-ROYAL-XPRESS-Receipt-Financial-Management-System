# Deployment, Supabase Integration & Backup Guide

This guide covers connecting **D.A ROYAL XPRESS** to the production **Supabase (West EU - Ireland)** project and **GitHub** repository (`da-royal-xpressgh/D.A-ROYAL-XPRESS-Receipt-Financial-Management-System`), applying version-controlled SQL migrations, verifying Row Level Security, and managing JSON/PostgreSQL backups.

---

## 1. Pre-Migration JSON Backup

Before any live database migration runs:
1. A clean snapshot of `data/darx_db.json` has been archived at:
   `data/backups/darx_db.backup.20261205T192215Z.json`
2. Running `npm run migrate:supabase` automatically creates an additional timestamped snapshot (`data/backups/darx_db.pre_supabase_migration.<timestamp>.json`) before touching PostgreSQL.
3. Backup files under `data/backups/` are excluded by `.gitignore` so operational financial records and contact details are never pushed to Git.

---

## 2. Configure Secrets in AI Studio / Hosting Environment

Obtain the following values from **Supabase Dashboard → Project Settings → API & Database** for project `D.A-ROYAL-...-Financial-Management-System` (West EU, Ireland):

1. `SUPABASE_URL` — Project URL (`https://<project-ref>.supabase.co`)
2. `SUPABASE_ANON_KEY` (or `SUPABASE_PUBLISHABLE_KEY`) — Publishable / anon public key
3. `SUPABASE_SERVICE_ROLE_KEY` — Secret service role key (**never** put in `VITE_` variables or client code)
4. `DATABASE_URL` — PostgreSQL URI (Session/Transaction pooler or direct connection string with password)

Once added, restart the server and verify:
- `GET /api/system/db-status` returns `"dbMode": "postgres"`, `"connected": true`, and `"missingEnv": []`.
- `GET /api/config/public` returns `"authEnabled": true` with the public Project URL and publishable key only.

---

## 3. Apply SQL Migrations & Import Existing Data

With `DATABASE_URL` (and optionally `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`) set:

```bash
npm run migrate:supabase
```

This command executes inside transactions:
1. Applies `supabase/migrations/20261205000001_initial_schema.sql` through `20261205000004_seed_defaults.sql` in order and records checksums in `public.darx_migration_history`.
2. Syncs `permissions` and `role_permissions` from `src/constants/rolesAndPermissions.ts`.
3. Idempotently imports all records from `data/darx_db.json` (settings, roles, staff profiles, customers, products, transactions, service orders, order items, receipts, receipt items, payments, delivery logs, audit logs) preserving legacy IDs via `legacy_id` so UI behavior remains unchanged.
4. Links any pre-existing Supabase Auth users in `auth.users` by email to `public.profiles.auth_user_id`.

### Provisioning Staff Sign-In Accounts
Once Supabase Auth is enabled:
- Either create initial Admin login credentials in **Supabase Dashboard → Authentication → Users** (matching the admin email in `profiles`) and re-run `npm run migrate:supabase` to link `auth_user_id`, **or**
- While signed in as an Admin with `staff:manage`, create new staff accounts via **Staff & Audit → Add Staff** with an initial password (min 8 chars), which provisions the Supabase Auth user and links `profiles.auth_user_id` automatically.

---

## 4. Connect GitHub Repository & Enable Supabase GitHub Branching

Why Supabase Dashboard shows **"No repository connected / No branches / No migrations"** until linked:
Supabase's hosted GitHub integration links a GitHub repository via OAuth inside the Supabase Dashboard and tracks migrations stored under `supabase/migrations/`.

1. **Push the local repository to GitHub:**
   ```bash
   git remote -v
   # origin -> https://github.com/da-royal-xpressgh/D.A-ROYAL-XPRESS-Receipt-Financial-Management-System.git
   git push -u origin main
   ```
   *(If pushing from CLI, authenticate via `gh auth login` or a credential helper; never embed tokens inside `git remote` URLs.)*
2. **Connect in Supabase Dashboard:**
   - Open your project in **Supabase Dashboard → Integrations → GitHub** (or **Project Settings → Integrations**).
   - Authorize the GitHub app for organization `da-royal-xpressgh` and select repository `D.A-ROYAL-XPRESS-Receipt-Financial-Management-System`.
   - Set **Production branch** to `main` and confirm **Supabase directory** is `supabase` (so `supabase/migrations/*.sql` are detected automatically).
3. After connecting, future pushes to `main` touching `supabase/migrations/` will appear under **Branches & Migrations** in the Supabase Dashboard.

---

## 5. Security Safeguards

- **Service Role Isolation:** `SUPABASE_SERVICE_ROLE_KEY` and `DATABASE_URL` stay exclusively on the server (`server/supabase.ts` and `scripts/migrate_to_supabase.ts`) and are never bundled into `dist/`.
- **Strict JWT Verification:** When Supabase Auth is active (`authEnabled: true`), `server.ts` requires a cryptographically verified `Authorization: Bearer <token>` JWT and rejects `x-user-id` header spoofing.
- **Database Row Level Security:** All 20 public tables and 4 storage buckets have RLS enabled with role- and permission-checked policies (`has_permission()`, `current_staff_role()`).
- **Private Storage Buckets:** `receipt-attachments`, `staff-avatars`, and `financial-documents` are private buckets accessed only via short-lived signed URLs (`GET /api/attachments/:id/url`).
