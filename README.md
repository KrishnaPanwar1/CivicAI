# 🏛️ CivicAI — Smart Public Grievance Management Platform

[![Python](https://img.shields.io/badge/Python-3.11%2B-blue.svg)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688.svg)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18-61DAFB.svg)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue.svg)](https://www.typescriptlang.org)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.4-38B2AC.svg)](https://tailwindcss.com)
[![Status](https://img.shields.io/badge/Production-Ready-emerald.svg)]()

**CivicAI** is an AI-powered, multi-tenant, white-label civic redressal and SLA enforcement command platform built for modern municipal corporations. Tested and calibrated for **Dehradun Municipal Corporation (Uttarakhand)** across 12 wards and 8 departments.

---

## ⚡ Local Development Quickstart

```bash
# 1. Clone & Enter Directory
cd CivicAI

# 2. Copy the local-only environment template
cp .env.example .env

# 3. Setup Python Virtual Environment & Dependencies
python -m venv .venv
source .venv/bin/activate  # Or on Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt

# 4. Seed local SQLite demo data only (never use this for production)
python scripts/seed.py

# 5. Start Backend API Server (Port 8000)
cd backend && uvicorn app.main:app --reload --port 8000

# In a second terminal, start the Frontend Development Server (Port 5173)
cd frontend && npm install && npm run dev
```

---

## Supabase Setup

The frontend uses Supabase Auth for sign-in and the FastAPI backend uses PostgreSQL/SQLAlchemy for application data. The browser does not query CivicAI tables directly.

1. Copy `.env.example` to the repository-root `.env`. Set `DATABASE_URL` to the PostgreSQL URI from **Supabase → Connect** (server-side only), set a unique `SECRET_KEY`, and fill `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
2. Copy `frontend/.env.example` to `frontend/.env`. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and the deployed `VITE_API_BASE_URL` as needed. Only the publishable key belongs in frontend configuration; never put the database password or a service-role/secret key in a `VITE_*` variable.
3. In Supabase Auth, enable the sign-in providers you intend to use, set the site URL, and add local and deployed frontend URLs to the allowed redirect URLs. Keep email confirmation enabled for production.
4. Create/invite staff accounts through a trusted administrative process and ensure each confirmed Supabase Auth email matches its CivicAI profile. New sign-ups receive the `citizen` role; never assign staff roles from browser-provided metadata.
5. Review the current database schema before applying migrations. `supabase_schema.sql` is generated from the current ORM and is for a clean database only; do not run it against an existing database without first reconciling its tables and columns. The versioned migrations enable RLS and revoke direct `anon`/`authenticated` table access because application table access is through FastAPI.

The migration helper is a no-op unless `--apply` is passed, and then requires typing `APPLY`. Review the migration and confirm the exact intended remote changes before using it. No Supabase migration is run automatically by the app.

---

## 🚀 Key Feature Matrix

### Citizen Experience
- **F1: 3-Step Grievance Wizard (Snap, Locate, Confirm)**: Client-side WebWorker image compression, EXIF GPS coordinate extraction and privacy-preserving metadata stripping, Web Speech voice-to-text input, and unique alphanumeric tracking IDs (`CVC-YYYY-XXXXXX`) with downloadable QR codes.
- **F2: Real-time Animated AI Chips**: Sub-3-second CPU inference predicting category, department routing, and priority rating before final submission.
- **F3: Geospatial Precision**: Draggable Leaflet pin, 'Use my GPS' geolocate, Nominatim reverse geocoding with rate-limiting cache, Point-in-Polygon ward auto-detection (`shapely`), and >300m EXIF GPS mismatch alert.
- **F4: Multimodal Duplicate Detection**: 150m spatial query combined with multimodal similarity (0.5 text Jaccard + 0.3 image pHash + 0.2 distance decay). High duplicates (>0.82) auto-link; near-duplicates (0.65-0.82) prompt citizens to "Me Too" upvote.
- **F6: Delivery-Style Live Tracking**: Transparent timeline stages (*Submitted* → *Triaged* → *Assigned* → *In Progress* → *Resolved* → *Verified*), SLA countdown timer, before/after interactive image comparison slider, and 1-5 star citizen closure confirmation (+15 Civic Points).

### Operational & Command Center
- **F5: Department Routing & Officer Workflow**: Category-to-department matrix, ward-based officer assignment, mandatory reassignment audit reason, and immutable event logs.
- **F7: Spatial Hotspot Clustering**: HDBSCAN/DBSCAN spatial clustering on Haversine distance generating Shapely convex hull polygons and priority-weighted severity scores.
- **F8: Geo Command Center**: Fullscreen GIS map featuring ward choropleths, HDBSCAN cluster polygons, pulsing coral SLA-breach pins, KPI performance counters, slide-over complaint drawers, and AI daily briefings (E9).
- **F9: Executive Reporting Engine**: Automated monthly and on-demand report exports in PDF (ReportLab), CSV, and responsive HTML format.

### Platform Extras (E1 - E15)
- **E1**: Full Hindi (हिन्दी) & English bilingual localization via `i18next`.
- **E2**: "Me Too" duplicate upvote counters amplifying high-density neighborhood issues.
- **E3**: Explainable AI priority decision cards (Top-3 reasons).
- **E4**: Officer feedback loop tracking AI corrections (`scripts/retrain.py`).
- **E5**: Automated 3-tier SLA escalation engine (L1 → L2 → L3).
- **E6**: Interactive split before/after verification slider.
- **E7**: Gamification with Civic Points and badges (*Clean Warden*, *Civic Guardian*).
- **E8**: Public transparency portal with live city KPIs and resolution showcase.
- **E9**: Daily AI executive operational narrative brief.
- **E10**: Monsoon-aware Himalayan ETA prediction model (July-September regression boost).
- **E11**: 'Ask CivicAI' interactive floating assistant answering tracking IDs and FAQs.
- **E12**: Multi-city white-label tenant architecture configured via `config/city.json`.
- **E13**: External developer API keys with scoped HMAC authorization.
- **E14**: Immutable audit log table recording every administrative action.
- **E15**: WCAG AA accessible dark mode with mission control styling.

---

## 🧪 Testing & Validation

Backend includes 36 unit and integration tests covering auth, filing, ML inference, SLA escalations, geo PIP, and report generation:

```bash
# Run backend test suite
pytest backend/tests/ -v

# Run frontend production build
cd frontend && npm run build
```

---

## 🏛️ City Customization & White-Labeling

To adapt CivicAI to any new city, edit `config/city.json`:

```json
{
  "city_name": "Dehradun",
  "state": "Uttarakhand",
  "center": [30.3165, 78.0322],
  "zoom": 12,
  "tenant_slug": "dehradun",
  "branding": {
    "primary_color": "#0B1220",
    "accent_color": "#F59E0B"
  }
}
```
GeoJSON boundary and ward files are stored in `data/geojson/`.

---

## 📦 Docker Deployment

```bash
# Launch PostgreSQL, FastAPI, and Nginx Web with one command:
docker-compose up -d --build
```
Web app will be available at `http://localhost:3000` and API documentation at `http://localhost:8000/docs`.

## ☁️ Render Backend Deployment

The root `render.yaml` defines the FastAPI backend and an optional static frontend. The backend's `DATABASE_URL`, `DATABASE_SSL_ROOT_CERT`, `SUPABASE_PUBLISHABLE_KEY`, and `CORS_ORIGINS` are intentionally marked `sync: false`: enter them in Render's Blueprint setup or the service's Environment page rather than committing credentials. Set `DATABASE_URL` to the Supabase PostgreSQL connection URI from **Supabase → Connect**, `SUPABASE_PUBLISHABLE_KEY` to the project's publishable key, and `CORS_ORIGINS` to the exact origin of the deployed frontend (for example `https://your-site.vercel.app`, without a trailing slash). `SECRET_KEY` is generated by Render.

For verified TLS to Supabase PostgreSQL, download the project's root certificate from **Supabase → Project Settings → Database → SSL Configuration**. Add it to the Render service as a Secret File at `/etc/secrets/supabase-root.crt`, then set `DATABASE_SSL_ROOT_CERT=/etc/secrets/supabase-root.crt` in the service environment. Do not disable certificate verification to work around TLS errors.

If the Render Blueprint has already created its own PostgreSQL database, this backend configuration no longer uses it. Keep or remove that unused database from Render only after checking whether it contains data or incurs charges.

---

## ⚡ Vercel Deployment (Frontend)

CivicAI is pre-configured for instant deployment on [Vercel](https://vercel.com). Both root and frontend `vercel.json` configurations are included with SPA client-side routing rewrites, PWA service worker cache invalidation, and static asset optimizations.

### Option A: Via Vercel Web Dashboard (Recommended)

1. **Push your code to GitHub**:
   ```bash
   git add .
   git commit -m "Configure Vercel deployment and API client"
   git push origin main
   ```
2. Go to [vercel.com/new](https://vercel.com/new) and import your repository (`KrishnaPanwar1/CivicAI`).
3. In **Project Settings**:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `frontend` *(or leave as `./` to use root `vercel.json`)*
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. In **Environment Variables**, add for Production:
   - `VITE_API_BASE_URL`: your FastAPI backend origin, such as `https://civicai-api.onrender.com` (do not append `/api/v1`)
   - `VITE_SUPABASE_URL`: `https://nnclhdfluesymmnhsqyc.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: the Supabase publishable key
5. Click **Deploy**.

When changing Vercel environment variables for an existing deployment, trigger a new deployment for the values to be included in the Vite build. Never add `DATABASE_URL`, a database password, or a Supabase secret/service-role key to Vercel or any `VITE_*` variable.

### Option B: Via Vercel CLI

```bash
# 1. Install Vercel CLI globally
npm install -g vercel

# 2. Login to Vercel
vercel login

# 3. Deploy from the frontend directory
cd frontend
vercel

# 4. Deploy to production
vercel --prod
```
