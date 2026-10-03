# Scenario-specific response and post-incident content for VEYLANCE reports.
#
# Data integrity rules:
#   - Nothing here claims an analyst executed anything.
#   - Containment guidance is labelled SIMULATION ONLY.
#   - Eradication / Recovery / Recommendations / Pending actions are labelled
#     RECOMMENDED - NOT EXECUTED.
#   - Lessons are labelled SCENARIO PLAYBOOK GUIDANCE.
#   - Analyst-recorded case data always takes precedence in the canonical report.

SIMULATION_ONLY = "SIMULATION ONLY"
NOT_EXECUTED = "RECOMMENDED - NOT EXECUTED"
PLAYBOOK_GUIDANCE = "SCENARIO PLAYBOOK GUIDANCE"
ANALYST_RECORDED = "ANALYST RECORDED ACTION"
ANALYST_DETERMINED = "ANALYST DETERMINED"

SCENARIO_RESPONSE = {
    "brute_force": {
        "label": "Brute Force Authentication",
        "phases": [
            {
                "phase": "Immediate Response",
                "steps": [
                    "Identify the affected account(s) and the source of repeated authentication attempts.",
                    "Confirm whether any authentication attempt succeeded after the failures.",
                    "Preserve authentication telemetry for the observed window."
                ]
            },
            {
                "phase": "Containment",
                "steps": [
                    "SIMULATION ONLY - Disable or protect the affected account and restrict the identified source of repeated authentication attempts.",
                    "SIMULATION ONLY - Block or rate-limit the offending source address at the access control layer."
                ]
            },
            {
                "phase": "Eradication",
                "steps": [
                    "RECOMMENDED - NOT EXECUTED - Reset compromised credentials and revoke active sessions or tokens where applicable.",
                    "RECOMMENDED - NOT EXECUTED - Remove any unauthorized access established after the successful authentication."
                ]
            },
            {
                "phase": "Recovery",
                "steps": [
                    "RECOMMENDED - NOT EXECUTED - Restore normal authentication access after credential remediation.",
                    "RECOMMENDED - NOT EXECUTED - Continue monitoring authentication activity for recurrence."
                ]
            }
        ],
        "containment": [
            "SIMULATION ONLY - Disable or protect the affected account and restrict the identified source of repeated authentication attempts."
        ],
        "eradication": [
            "RECOMMENDED - NOT EXECUTED - Reset compromised credentials, revoke active sessions or tokens where applicable, and remove unauthorized access."
        ],
        "recovery": [
            "RECOMMENDED - NOT EXECUTED - Restore normal authentication access after credential remediation and continue monitoring for recurrence."
        ],
        "recommendations": [
            "Enforce MFA for the affected accounts.",
            "Review authentication controls and lockout policy.",
            "Investigate additional accounts targeted by the same source.",
            "Monitor repeated authentication failures from the identified source."
        ],
        "lessons_learned": [
            "Repeated authentication failures followed by a successful authentication should be correlated and investigated as a potential account-compromise sequence."
        ],
        "pending_actions": [
            "Review targeted accounts.",
            "Verify MFA coverage.",
            "Monitor source indicators.",
            "Review related authentication activity."
        ]
    },
    "suspicious_powershell": {
        "label": "Suspicious PowerShell",
        "phases": [
            {
                "phase": "Immediate Response",
                "steps": [
                    "Confirm the PowerShell execution context (user, parent process, host).",
                    "Preserve the command line and any decoded content as evidence."
                ]
            },
            {
                "phase": "Containment",
                "steps": [
                    "SIMULATION ONLY - Isolate the affected host or user context for investigation.",
                    "SIMULATION ONLY - Restrict the execution policy or block the observed command pattern on the affected host."
                ]
            },
            {
                "phase": "Eradication",
                "steps": [
                    "RECOMMENDED - NOT EXECUTED - Remove the suspicious execution chain and investigate persistence mechanisms.",
                    "RECOMMENDED - NOT EXECUTED - Review associated payload indicators (files, registry, scheduled tasks)."
                ]
            },
            {
                "phase": "Recovery",
                "steps": [
                    "RECOMMENDED - NOT EXECUTED - Validate host integrity and restore normal operation.",
                    "RECOMMENDED - NOT EXECUTED - Monitor for repeat execution of the observed command."
                ]
            }
        ],
        "containment": [
            "SIMULATION ONLY - Isolate the affected host or user context for investigation."
        ],
        "eradication": [
            "RECOMMENDED - NOT EXECUTED - Remove the suspicious execution chain, investigate persistence, and review associated payload indicators."
        ],
        "recovery": [
            "RECOMMENDED - NOT EXECUTED - Validate host integrity and monitor for repeat execution."
        ],
        "recommendations": [
            "Review PowerShell logging coverage (script block and module logging).",
            "Investigate related process activity on the affected host.",
            "Review decoded or obfuscated command content where available.",
            "Correlate related indicators such as dropped files and network destinations."
        ],
        "lessons_learned": [
            "Obfuscated or encoded PowerShell activity requires contextual analysis rather than relying on a single command-line indicator."
        ],
        "pending_actions": [
            "Review related hosts.",
            "Investigate associated indicators.",
            "Validate endpoint telemetry coverage."
        ]
    },
    "impossible_travel": {
        "label": "Impossible Travel",
        "phases": [
            {
                "phase": "Immediate Response",
                "steps": [
                    "Confirm the identity, sign-in locations and timestamps involved.",
                    "Determine whether the activity is explainable (travel, VPN, mobile network)."
                ]
            },
            {
                "phase": "Containment",
                "steps": [
                    "SIMULATION ONLY - Protect the affected identity while authentication activity is reviewed.",
                    "SIMULATION ONLY - Revoke suspicious sessions for the affected identity."
                ]
            },
            {
                "phase": "Eradication",
                "steps": [
                    "RECOMMENDED - NOT EXECUTED - Reset credentials or revoke suspicious sessions when compromise is established.",
                    "RECOMMENDED - NOT EXECUTED - Remove any unauthorized access derived from the anomalous sign-in."
                ]
            },
            {
                "phase": "Recovery",
                "steps": [
                    "RECOMMENDED - NOT EXECUTED - Restore trusted access for the affected identity.",
                    "RECOMMENDED - NOT EXECUTED - Continue authentication monitoring for recurrence."
                ]
            }
        ],
        "containment": [
            "SIMULATION ONLY - Protect the affected identity while authentication activity is reviewed."
        ],
        "eradication": [
            "RECOMMENDED - NOT EXECUTED - Reset credentials or revoke suspicious sessions when compromise is established."
        ],
        "recovery": [
            "RECOMMENDED - NOT EXECUTED - Restore trusted access and continue authentication monitoring."
        ],
        "recommendations": [
            "Enforce MFA for the affected identity.",
            "Review sign-in history for the observed window.",
            "Investigate token and session activity for reuse."
        ],
        "lessons_learned": [
            "Geographic anomalies require contextual validation before concluding identity compromise."
        ],
        "pending_actions": [
            "Review additional sign-ins.",
            "Validate user context (travel, VPN, mobile network).",
            "Monitor for recurrence."
        ]
    },
    "suspicious_process_execution": {
        "label": "Suspicious Process Execution",
        "phases": [
            {
                "phase": "Immediate Response",
                "steps": [
                    "Confirm the process, parent process and executing identity or service.",
                    "Preserve process and command-line telemetry for the observed window."
                ]
            },
            {
                "phase": "Containment",
                "steps": [
                    "SIMULATION ONLY - Isolate the affected host and restrict the observed process execution context.",
                    "SIMULATION ONLY - Terminate the observed process on the affected host."
                ]
            },
            {
                "phase": "Eradication",
                "steps": [
                    "RECOMMENDED - NOT EXECUTED - Remove suspicious process artifacts and review persistence mechanisms.",
                    "RECOMMENDED - NOT EXECUTED - Review the calling service or parent process for exposure."
                ]
            },
            {
                "phase": "Recovery",
                "steps": [
                    "RECOMMENDED - NOT EXECUTED - Validate host integrity from a trusted state.",
                    "RECOMMENDED - NOT EXECUTED - Restore normal service operation and monitor for recurrence."
                ]
            }
        ],
        "containment": [
            "SIMULATION ONLY - Isolate the affected host and restrict the observed process execution context."
        ],
        "eradication": [
            "RECOMMENDED - NOT EXECUTED - Terminate and remove the suspicious execution chain, and review persistence mechanisms."
        ],
        "recovery": [
            "RECOMMENDED - NOT EXECUTED - Validate host integrity from a trusted state and restore normal service operation."
        ],
        "recommendations": [
            "Review process and command-line telemetry coverage on the affected host.",
            "Validate parent and child process relationships for the observed execution.",
            "Investigate the calling service or parent process for exposure.",
            "Correlate the execution with related network and file activity."
        ],
        "lessons_learned": [
            "Unusual process chains originating from service or web-server contexts require review of the parent process and its exposure."
        ],
        "pending_actions": [
            "Review related hosts.",
            "Investigate parent process exposure.",
            "Validate endpoint telemetry coverage."
        ]
    },
    "malicious_file_ioc": {
        "label": "Malicious File / IOC Investigation",
        "phases": [
            {
                "phase": "Immediate Response",
                "steps": [
                    "Validate the detection, affected host and the file or indicator involved.",
                    "Preserve relevant evidence such as the suspicious payload and its metadata.",
                    "Identify related users, hosts and IOCs."
                ]
            },
            {
                "phase": "Containment",
                "steps": [
                    "SIMULATION ONLY - Isolate the affected host and block the identified file and network indicators.",
                    "SIMULATION ONLY - Quarantine the suspicious file on the affected host."
                ]
            },
            {
                "phase": "Eradication",
                "steps": [
                    "RECOMMENDED - NOT EXECUTED - Remove the malicious file and any artifacts it created.",
                    "RECOMMENDED - NOT EXECUTED - Remove persistence mechanisms created by the payload."
                ]
            },
            {
                "phase": "Recovery",
                "steps": [
                    "RECOMMENDED - NOT EXECUTED - Restore affected systems from a trusted state where required.",
                    "RECOMMENDED - NOT EXECUTED - Monitor for recurrence of the identified indicators."
                ]
            }
        ],
        "containment": [
            "SIMULATION ONLY - Isolate the affected host and block the identified file and network indicators."
        ],
        "eradication": [
            "RECOMMENDED - NOT EXECUTED - Remove the malicious file and artifacts, and remove any persistence created by it."
        ],
        "recovery": [
            "RECOMMENDED - NOT EXECUTED - Restore affected systems from a trusted state and monitor for recurrence of the indicators."
        ],
        "recommendations": [
            "Block the identified indicators at perimeter and endpoint controls.",
            "Quarantine and remove the malicious file.",
            "Review the download source and user exposure.",
            "Search the estate for related indicator activity."
        ],
        "lessons_learned": [
            "Downloaded executable content should be validated against file and network indicators before being treated as an isolated event."
        ],
        "pending_actions": [
            "Confirm indicator blocking.",
            "Search for related indicator activity.",
            "Validate endpoint detection coverage."
        ]
    },
    "multi_stage_attack": {
        "label": "Multi-Stage Attack",
        "phases": [
            {
                "phase": "Immediate Response",
                "steps": [
                    "Reconstruct the full attack chain across every observed stage.",
                    "Confirm affected identities, hosts and indicators for each stage.",
                    "Preserve telemetry supporting each observed stage."
                ]
            },
            {
                "phase": "Containment",
                "steps": [
                    "SIMULATION ONLY - Isolate affected hosts and identities while the full attack chain is reconstructed.",
                    "SIMULATION ONLY - Block identified network and file indicators observed in any stage."
                ]
            },
            {
                "phase": "Eradication",
                "steps": [
                    "RECOMMENDED - NOT EXECUTED - Remove all identified malicious artifacts across every observed stage.",
                    "RECOMMENDED - NOT EXECUTED - Revoke compromised credentials and sessions."
                ]
            },
            {
                "phase": "Recovery",
                "steps": [
                    "RECOMMENDED - NOT EXECUTED - Restore affected systems from a trusted state.",
                    "RECOMMENDED - NOT EXECUTED - Re-enable services after validation and monitor for recurrence."
                ]
            }
        ],
        "containment": [
            "SIMULATION ONLY - Isolate affected hosts and identities while the full attack chain is reconstructed.",
            "SIMULATION ONLY - Block identified network and file indicators observed in any stage."
        ],
        "eradication": [
            "RECOMMENDED - NOT EXECUTED - Remove all identified malicious artifacts across every observed stage and revoke compromised credentials."
        ],
        "recovery": [
            "RECOMMENDED - NOT EXECUTED - Restore systems from a trusted state, re-enable services after validation, and monitor for recurrence."
        ],
        "recommendations": [
            "Treat all observed stages as related and respond as a single incident.",
            "Reset credentials for affected identities.",
            "Block all identified network and file indicators.",
            "Review privilege and authentication activity across the estate.",
            "Validate detection coverage for each observed stage."
        ],
        "lessons_learned": [
            "Coordinated multi-stage activity should be reconstructed end-to-end so containment addresses every observed stage, not only the initial detection."
        ],
        "pending_actions": [
            "Validate containment across all stages.",
            "Review related identities and hosts.",
            "Confirm indicator blocking.",
            "Verify detection coverage for each stage."
        ]
    },
    "generic": {
        "label": "General Incident Response",
        "phases": [
            {
                "phase": "Immediate Response",
                "steps": [
                    "Assess the scope of the incident.",
                    "Gather and preserve supporting evidence."
                ]
            },
            {
                "phase": "Containment",
                "steps": [
                    "SIMULATION ONLY - Restrict the affected scope while the investigation is completed."
                ]
            },
            {
                "phase": "Eradication",
                "steps": [
                    "RECOMMENDED - NOT EXECUTED - Remove confirmed malicious activity and artifacts identified during the investigation."
                ]
            },
            {
                "phase": "Recovery",
                "steps": [
                    "RECOMMENDED - NOT EXECUTED - Restore normal operations and monitor for recurrence."
                ]
            }
        ],
        "containment": [
            "SIMULATION ONLY - Restrict the affected scope while the investigation is completed."
        ],
        "eradication": [
            "RECOMMENDED - NOT EXECUTED - Remove confirmed malicious activity and artifacts identified during the investigation."
        ],
        "recovery": [
            "RECOMMENDED - NOT EXECUTED - Restore normal operations and monitor for recurrence."
        ],
        "recommendations": [
            "Validate detection coverage for the observed activity.",
            "Review related identities, hosts and indicators.",
            "Confirm containment scope before closure."
        ],
        "lessons_learned": [
            "Findings should be recorded against telemetry evidence so closure decisions remain auditable."
        ],
        "pending_actions": [
            "Complete review of related activity.",
            "Confirm indicator disposition.",
            "Validate monitoring for recurrence."
        ]
    }
}

SCENARIO_ALIASES = {
    "brute_force": "brute_force",
    "suspicious_powershell": "suspicious_powershell",
    "impossible_travel": "impossible_travel",
    "suspicious_process_execution": "suspicious_process_execution",
    "malicious_file_ioc": "malicious_file_ioc",
    "multi_stage_attack": "multi_stage_attack",
    "generic": "generic"
}

# Scenario Library ordering (backend/api/scenarios.py + frontend ScenarioLibrary)
SCENARIO_BY_NUMBER = {
    "1": "brute_force",
    "2": "suspicious_powershell",
    "3": "impossible_travel",
    "4": "suspicious_process_execution",
    "5": "malicious_file_ioc",
    "6": "multi_stage_attack"
}

# Ordered keyword rules - first match wins.
_SCENARIO_KEYWORDS = [
    ("multi_stage_attack", ("multi-stage", "multistage", "multi stage")),
    ("impossible_travel", ("impossible travel", "vpn anomaly", "impossible_travel")),
    ("suspicious_powershell", ("powershell",)),
    ("suspicious_process_execution", ("process execution", "suspicious process", "discovery")),
    ("malicious_file_ioc", ("malware", "malicious file", "malicious download", "ioc", "c2 connection", "payload", "invoice")),
    ("brute_force", ("brute force", "bruteforce", "account compromise", "credential", "authentication", "login after"))
]


def detect_scenario(texts):
    """Map case/alert/classification text to a scenario key.

    Priority: explicit "Scenario <n>" reference, then case/alert keyword match.
    Always returns a key present in SCENARIO_RESPONSE.
    """
    import re

    corpus = [str(t) for t in texts if t]
    if not corpus:
        return "generic"

    joined = " ".join(corpus).lower()

    # Explicit Scenario Library reference, e.g. "Investigation for Scenario 4"
    explicit = re.search(r"scenario\s*[-_#]?\s*([1-6])\b", joined)
    if explicit:
        return SCENARIO_BY_NUMBER.get(explicit.group(1), "generic")

    for key, keywords in _SCENARIO_KEYWORDS:
        for kw in keywords:
            if kw in joined:
                return key

    return "generic"


def get_scenario_response_bundle(scenario):
    """Return the response/post-incident content bundle for a scenario key."""
    if scenario not in SCENARIO_RESPONSE:
        if scenario in SCENARIO_ALIASES:
            scenario = SCENARIO_ALIASES[scenario]
        else:
            scenario = "generic"
    return SCENARIO_RESPONSE[scenario]


def get_response_plan(classification_category, classification_type, scenario=None):
    """Build the recommended response plan (phases + steps).

    When a scenario key is known, the scenario-specific playbook is used so the
    plan is meaningful for the incident actually being reported. Otherwise the
    original classification-driven behaviour is preserved.
    """
    if scenario:
        bundle = get_scenario_response_bundle(scenario)
        if scenario != "generic":
            return bundle["phases"]

    classification = str(classification_category).lower() + " " + str(classification_type).lower()

    if "malware" in classification or "malicious" in classification or "download" in classification:
        return [
            {
                "phase": "Immediate Response",
                "steps": [
                    "Validate the detection and affected host.",
                    "Preserve relevant evidence (e.g. malicious payload).",
                    "Identify related users, hosts, and IOCs."
                ]
            },
            {
                "phase": "Containment",
                "steps": [
                    "Isolate affected host from the network.",
                    "Block confirmed malicious network indicators at firewall.",
                    "Review related hosts for the same indicators."
                ]
            },
            {
                "phase": "Eradication",
                "steps": [
                    "Remove malicious artifacts where confirmed.",
                    "Investigate persistence mechanisms (registry, scheduled tasks).",
                    "Reset/rotate affected credentials where evidence indicates exposure."
                ]
            },
            {
                "phase": "Recovery",
                "steps": [
                    "Restore affected systems from trusted state where required.",
                    "Re-enable services after validation.",
                    "Monitor for recurrence."
                ]
            }
        ]
    elif "credential" in classification or "brute" in classification or "auth" in classification:
        return [
            {
                "phase": "Immediate Response",
                "steps": [
                    "Identify compromised accounts and origin IP.",
                    "Assess whether authentication was successful."
                ]
            },
            {
                "phase": "Containment",
                "steps": [
                    "Suspend compromised user accounts.",
                    "Block the offending IP addresses."
                ]
            },
            {
                "phase": "Eradication",
                "steps": [
                    "Force password resets on compromised accounts.",
                    "Revoke active session tokens."
                ]
            },
            {
                "phase": "Recovery",
                "steps": [
                    "Restore user access post-validation.",
                    "Enforce Multi-Factor Authentication (MFA)."
                ]
            }
        ]

    # Default plan
    return [
        {
            "phase": "Immediate Response",
            "steps": ["Assess the scope of the incident.", "Gather evidence."]
        },
        {
            "phase": "Containment",
            "steps": ["Contain the affected systems or accounts."]
        },
        {
            "phase": "Eradication",
            "steps": ["Remove the underlying threat."]
        },
        {
            "phase": "Recovery",
            "steps": ["Restore normal operations and monitor."]
        }
    ]
