# VEYLANCE Architecture

## Overview
VEYLANCE utilizes a decoupled, modern architecture optimized for security, isolation, and rapid deployment.

### Frontend
- **React 18** (TypeScript, Vite)
- **TailwindCSS** (Styling, Liquid Glass UI)
- **React Router** (Navigation)
- **Framer Motion** (Micro-animations)
- **Recharts** (Data Visualization)

### Backend
- **FastAPI** (Python 3.10+)
- **SQLAlchemy** (ORM)
- **Alembic** (Database Migrations)
- **Pydantic** (Schema Validation)
- **Passlib/bcrypt** (Cryptography)

### Database
- **PostgreSQL**: Production data store via Railway.
- **SQLite**: Local development and fallback reference environment.

### Infrastructure & Deployment
- **Browser** -> **Vercel** (Serves static React frontend)
- **Vercel** -> **Railway FastAPI** (REST API over HTTPS)
- **Browser** -> **Railway FastAPI** (Secure WSS WebSocket connection)
- **Railway FastAPI** -> **Railway PostgreSQL** (Persistent state)

### WebSocket Scaling Limitation
*Current Limitation*: The WebSocket `ConnectionManager` is process-local. The backend is restricted to a single container replica. Horizontal scaling requires the implementation of a Redis Pub/Sub adapter to share state across multiple instances.
