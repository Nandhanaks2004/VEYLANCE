# VEYLANCE Platform Documentation

## 1. VEYLANCE Overview
VEYLANCE is an end-to-end Security Operations Center (SOC) investigation and simulation platform. It provides a cohesive interface bridging the gap between raw telemetry ingestion and final incident reporting.

## 2. Platform Purpose
The platform exists to train, simulate, and demonstrate the lifecycle of a cyber incident response. It solves the fragmentation problem by uniting Detection, Triage, Investigation, Threat Intelligence, and Reporting into a single pane of glass.

## 3. Key Capabilities
- **Telemetry Ingestion & Simulation**: Runtime generation of synthetic attack scenarios.
- **Real-time Live Stream**: WebSocket-delivered event streams.
- **Alert Triage**: Rule-based detection and correlation.
- **Deep Investigation**: IOC enrichment and forensic timelines.
- **MITRE ATT&CK Mapping**: Contextualizing attacker tactics and techniques.
- **Incident Reporting**: Automated PDF and Web-based export capabilities.

## 4. Intended Users
VEYLANCE is designed for cybersecurity students, junior analysts, and portfolio reviewers who need to experience or assess practical SOC methodologies in an isolated, secure environment.

## 5. Core SOC Investigation Workflow
Telemetry -> Detection -> Alert -> Triage -> Case Escalation -> Investigation -> Containment -> Recovery -> Reporting.

## 6. System Architecture
Built on a modern stack: React (Vite, TailwindCSS) for the frontend, FastAPI (Python) for the backend API and WebSocket management, and PostgreSQL as the relational data store.

## 7. Authentication and Workspace Model
Public self-registration automatically provisions a strict, private Workspace. A user cannot view, modify, or interact with another user's cases, alerts, or telemetry.

## 8. Telemetry and Event Handling
Raw events are processed, normalized, and broadcast via WebSockets to active clients within the respective workspace.

## 9. Detection Engineering
Rules evaluate incoming events. If thresholds are met, an Alert is generated and assigned to the workspace.

## 10. Alert Management and Triage
Analysts investigate alerts to determine confidence, severity, and potential false positives before escalating to a Case.

## 11. Investigation Workflow
The analyst explores forensic timelines, extracts IOCs, and maps behaviors to known threat models.

## 12. Evidence Handling
Relevant raw events and notes are appended to the case as immutable evidence.

## 13. IOC Investigation
Hashes, IP addresses, and domains are extracted and verified against internal mock Threat Intelligence feeds.

## 14. Threat Intelligence
Provides context on known malicious indicators to aid in severity scoring and response planning.

## 15. MITRE ATT&CK Integration
Aligns discovered behaviors with Enterprise ATT&CK v19.2 matrices for standardized reporting.

## 16. Case Management
Groups related alerts, evidence, and response tasks under a unified Incident Case (e.g., CASE-XXXX).

## 17. Guided Investigation Playbooks
Playbooks offer step-by-step guidance for specific attack types (e.g., Malware, Insider Threat).

## 18. Attack Reconstruction / Timeline
Visual chronological reconstruction of the attack path based on event timestamps.

## 19. Incident Classification
Categorizing the breach (e.g., Data Exfiltration, Ransomware) and determining the operational and security impact.

## 20. Response Planning
Formulating a strategic plan to mitigate the threat.

## 21. Case Closure
Finalizing the determination (True Positive / False Positive), capturing root cause, and appending lessons learned.

## 22. Incident Reporting
Generating a canonical JSON representation of the entire case lifecycle.

## 23. PDF / DOCX / CSV Exports
Automated transformation of the canonical report into downloadable formats (PDF currently supported; DOCX/CSV planned).

## 24. Security Architecture
See [SECURITY.md](SECURITY.md) for detailed controls, including JWT handling, CSRF protections, and Rate Limiting.

## 25. Workspace Isolation
All database queries implicitly enforce a `workspace_id` filter derived securely from the authenticated session context.

## 26. WebSocket Security
First-frame payload authentication verifies the session before subscribing the client to their specific workspace broadcast channel.

## 27. Production Architecture
See [ARCHITECTURE.md](ARCHITECTURE.md) and [DEPLOYMENT.md](DEPLOYMENT.md).

## 28. Data Protection
User passwords are encrypted via bcrypt. No unnecessary PII is collected. Soft-deletion retains forensic integrity while disabling access.

## 29. Backup and Recovery
Automated logical PostgreSQL backups ensure Disaster Recovery compliance.

## 30. Student Usage Workflow
Students register, launch synthetic scenarios, and practice end-to-end triage and reporting independently.

## 31. Simulation vs Real-World Boundaries
VEYLANCE operates strictly as a simulation. Execution of response plans (e.g., "Isolate Host") documents the intent but does not physically alter external networks or endpoints.

## 32. Current Limitations
- WebSockets are process-local; horizontal scaling of the backend requires a Redis pub/sub layer.
- Email verification is currently deferred.

## 33. Future Enhancements
- DOCX and CSV export support.
- Redis-backed horizontal scaling.
- Custom detection rule authoring UI.

## 34. Conclusion
VEYLANCE delivers a robust, secure, and isolated training ground that faithfully represents the modern SOC lifecycle from signal to evidence.
