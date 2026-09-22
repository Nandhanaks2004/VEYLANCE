from fastapi import APIRouter, HTTPException, Query
import requests
import os
import hashlib
import random
from typing import Dict, Any

router = APIRouter()

def is_ip(indicator: str) -> bool:
    import re
    return re.match(r"^(\d{1,3}\.){3}\d{1,3}$", indicator) is not None

def is_hash(indicator: str) -> bool:
    return len(indicator) in [32, 40, 64] and all(c in "0123456789abcdefABCDEF" for c in indicator)

@router.get("/{indicator}")
async def get_osint_enrichment(indicator: str) -> Dict[str, Any]:
    """
    Unified OSINT Lookup Engine.
    Queries Shodan InternetDB for IPs, Google DNS for domains, 
    and simulates VirusTotal enrichment for robust UI testing.
    """
    result = {
        "indicator": indicator,
        "type": "unknown",
        "shodan": None,
        "dns": None,
        "virustotal": None
    }
    
    # 1. Determine Indicator Type
    if is_ip(indicator):
        result["type"] = "ip"
    elif is_hash(indicator):
        result["type"] = "hash"
    else:
        result["type"] = "domain"

    headers = {"User-Agent": "Mozilla/5.0 SOC-Platform"}

    # 2. Query Shodan InternetDB (Real-Time)
    if result["type"] == "ip":
        try:
            resp = requests.get(f"https://internetdb.shodan.io/{indicator}", headers=headers, timeout=5)
            if resp.status_code == 200:
                result["shodan"] = resp.json()
            else:
                result["shodan"] = {"error": "Not found in Shodan InternetDB"}
        except Exception as e:
            result["shodan"] = {"error": str(e)}

    # 3. Query Google DNS (Real-Time)
    if result["type"] == "domain":
        try:
            resp = requests.get(f"https://dns.google/resolve?name={indicator}", headers=headers, timeout=5)
            if resp.status_code == 200:
                result["dns"] = resp.json()
            else:
                result["dns"] = {"error": "DNS resolution failed"}
        except Exception as e:
            result["dns"] = {"error": str(e)}

    # 4. VirusTotal Engine
    vt_key = os.environ.get("VT_API_KEY")
    if vt_key:
        try:
            vt_headers = {"x-apikey": vt_key}
            vt_resp = requests.get(f"https://www.virustotal.com/api/v3/search?query={indicator}", headers=vt_headers, timeout=5)
            if vt_resp.status_code == 200:
                result["virustotal"] = vt_resp.json()
        except:
            pass
            
    # Fallback to realistic mock if no key or query failed
    if not result["virustotal"]:
        # Generate a deterministic mock based on the indicator string
        seed = sum(ord(c) for c in indicator)
        random.seed(seed)
        
        malicious = random.randint(0, 93)
        if result["type"] == "hash" and malicious < 20:
            malicious = random.randint(50, 93) # hashes are usually heavily flagged in VT
        if indicator in ["8.8.8.8", "1.1.1.1", "google.com"]:
            malicious = 0
            
        total_engines = random.randint(85, 95)
        
        result["virustotal"] = {
            "mocked": True,
            "data": {
                "attributes": {
                    "last_analysis_stats": {
                        "malicious": malicious,
                        "suspicious": random.randint(0, 5) if malicious > 0 else 0,
                        "undetected": total_engines - malicious,
                        "harmless": random.randint(0, 10),
                    },
                    "reputation": random.randint(-50, 50) if malicious > 5 else random.randint(0, 100),
                    "popular_threat_classification": {
                        "suggested_threat_label": "trojan.generic" if malicious > 10 else None
                    }
                }
            }
        }

    return result
