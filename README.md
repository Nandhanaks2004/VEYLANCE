# VEYLANCE — SOC Investigation Platform

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Status](https://img.shields.io/badge/status-Production_Ready-success.svg)

VEYLANCE is a modern, end-to-end Security Operations Center (SOC) investigation and simulation platform designed to bridge the gap between raw telemetry ingestion and final incident reporting.

## Overview
VEYLANCE provides cybersecurity students and junior analysts a unified pane of glass to experience the complete incident response lifecycle in an isolated, secure, and simulated environment.

## Core Capabilities
- **Telemetry Ingestion**: Runtime synthetic attack scenario generation.
- **Live Stream**: Real-time WebSocket event delivery.
- **Detection & Triage**: Automated rule evaluation and alert generation.
- **Forensic Investigation**: Timeline reconstruction and IOC enrichment.
- **MITRE ATT&CK**: Contextualized adversary tactics and techniques.
- **Incident Reporting**: Automated canonical Web and PDF exports.

## Screenshots
*(Example representation of the platform)*
![VEYLANCE Dashboard](screenshots/dashboard.png)
*(Ensure the screenshots directory contains actual captures of the interface)*

## Architecture
- **Frontend**: React, TypeScript, Vite, TailwindCSS (Liquid Glass UI).
- **Backend**: FastAPI, Python, SQLAlchemy, Alembic.
- **Database**: PostgreSQL (Production) / SQLite (Local).

## MITRE ATT&CK dataset
The MITRE page reads a local STIX dataset at `backend/data/mitre/enterprise-attack.json`. This
third-party file (~54 MB) is intentionally **not** version-controlled; obtain it from
[mitre-attack/attack-stix-data](https://github.com/mitre-attack/attack-stix-data) and place it at
that path. The backend starts and all other features work without it.

## Security
VEYLANCE employs strict Workspace Isolation, ensuring that every user's telemetry, alerts, and cases remain completely private. Security controls include HttpOnly session cookies, CSRF protection, rate limiting, and robust input validation.

## Documentation
- [Main Platform Documentation](docs/VEYLANCE_PLATFORM_DOCUMENTATION.md)
- [User Guide](docs/USER_GUIDE.md)
- [Architecture Details](docs/ARCHITECTURE.md)
- [Security Controls](docs/SECURITY.md)
- [Deployment Guide](docs/DEPLOYMENT.md)

## Future Enhancements
- DOCX and CSV export capabilities.
- Redis-backed horizontal WebSocket scaling.
- Custom Detection Rule authoring.
