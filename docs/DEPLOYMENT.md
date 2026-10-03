# VEYLANCE Deployment Guide

## Production Architecture
VEYLANCE is deployed across Vercel (Frontend) and Railway (Backend & Database).

### 1. Database (Railway PostgreSQL)
- Provision a PostgreSQL 16+ instance.
- **Variables**: Generates `DATABASE_URL`.

### 2. Backend (Railway FastAPI)
- Deploy the Python backend using the standard Dockerfile/Uvicorn entrypoint.
- **Required Variables**:
  - `DATABASE_URL` (From DB phase)
  - `SECRET_KEY` (Strong cryptographic random string)
  - `ALLOWED_ORIGINS` (e.g., `https://soc-platform-staging.vercel.app`)
  - `ENVIRONMENT=production`
- **Migrations**: Railway automatically runs `alembic upgrade head` upon boot.

### 3. Frontend (Vercel React)
- Deploy the React application.
- **Required Variables**:
  - `VITE_API_BASE_URL` (e.g., `https://api.veylance-production.up.railway.app`)

## Rollback & Recovery
- **Vercel**: Instant deployment rollbacks via the dashboard.
- **Railway**: Immutable container rollbacks.
- **Database**: Restore from automated nightly snapshots if data corruption occurs.
