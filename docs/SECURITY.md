# VEYLANCE Security Architecture

## Preventive Controls
- **Public Self-Registration**: Safely bounded to collect minimal data.
- **Isolated Workspace Provisioning**: Users are hard-mapped to a private Workspace ID. 
- **Authentication**: Short-lived access credentials stored securely via `HttpOnly`, `Secure`, `SameSite=Lax` cookies.
- **CSRF Protection**: Native `SameSite` browser behaviors supplemented by explicit state-mutation token validation.
- **Origin Validation**: Strict CORS `ALLOWED_ORIGINS` policy. Wildcards are disabled.

## Detection & Monitoring Controls
- **Login/Registration Throttling**: SlowAPI limits brute-force and spam attempts (e.g., 5 attempts per 5 mins per IP).
- **Audit Logging**: All major actions (Login, Case Mutation, Scenario Execution) are recorded immutably.

## Data Protection Controls
- **Password Hashing**: Bcrypt with work-factor tuning.
- **Workspace Authorization**: All SQL queries implicitly enforce `workspace_id == current_workspace`. IDOR/BOLA is structurally prevented.
- **Data Minimization**: No invasive PII is collected. 

## Operational Controls
- **Secret Management**: No secrets committed to source. Driven entirely by platform environment variables (Vercel/Railway).
- **Dependency Auditing**: Regular `npm audit` and `safety` checks.
- **Backup/Restore**: Automated daily logical PostgreSQL backups via Railway.
