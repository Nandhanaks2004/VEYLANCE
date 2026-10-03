from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import Optional
import os
import httpx
import re
from datetime import datetime, timezone

router = APIRouter()

VIRUSTOTAL_API_KEY = os.getenv("VIRUSTOTAL_API_KEY")
VIRUSTOTAL_API_URL = "https://www.virustotal.com/api/v3"

class ThreatIntelResponse(BaseModel):
    indicator: str
    type: str
    malicious_score: int
    total_engines: int
    verdict: str
    categories: list[str]
    last_analysis_date: str
    provider: str
    details: dict

def determine_indicator_type(indicator: str) -> str:
    # IP Address
    if re.match(r"^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$", indicator):
        return "ip-address"
    # MD5 / SHA1 / SHA256 Hash
    if re.match(r"^[a-fA-F0-9]{32}$|^[a-fA-F0-9]{40}$|^[a-fA-F0-9]{64}$", indicator):
        return "file"
    # URL (Basic check)
    if indicator.startswith("http://") or indicator.startswith("https://"):
        return "url"
    # Domain (Basic check)
    if re.match(r"^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$", indicator):
        return "domain"
    return "unknown"

def generate_mock_response(indicator: str, ioc_type: str) -> ThreatIntelResponse:
    # Deterministic mock based on length to simulate different scores
    score = (len(indicator) * 7) % 100
    if indicator == "8.8.8.8" or "google" in indicator:
        score = 0
    
    verdict = "malicious" if score > 15 else ("suspicious" if score > 5 else "clean")
    
    categories = []
    if score > 50:
        categories = ["malware", "botnet"]
    elif score > 15:
        categories = ["spam", "phishing"]
        
    return ThreatIntelResponse(
        indicator=indicator,
        type=ioc_type,
        malicious_score=score,
        total_engines=94,
        verdict=verdict,
        categories=categories,
        last_analysis_date=datetime.now(timezone.utc).isoformat(),
        provider="Mock Threat Intel (No API Key)",
        details={
            "country": "US" if ioc_type == "ip-address" else None,
            "reputation": 100 - score,
            "tags": categories
        }
    )

@router.get("/lookup", response_model=ThreatIntelResponse)
async def lookup_indicator(indicator: str = Query(..., description="The IP, Domain, URL, or Hash to lookup")):
    ioc_type = determine_indicator_type(indicator)
    
    if ioc_type == "unknown":
        raise HTTPException(status_code=400, detail="Unsupported indicator format. Provide a valid IP, Domain, URL, or Hash.")
    
    # If no API key, use mock generator
    if not VIRUSTOTAL_API_KEY:
        return generate_mock_response(indicator, ioc_type)
        
    # Route for VT
    headers = {
        "x-apikey": VIRUSTOTAL_API_KEY
    }
    
    endpoint_map = {
        "ip-address": f"{VIRUSTOTAL_API_URL}/ip_addresses/{indicator}",
        "domain": f"{VIRUSTOTAL_API_URL}/domains/{indicator}",
        "file": f"{VIRUSTOTAL_API_URL}/files/{indicator}",
    }
    
    url = endpoint_map.get(ioc_type)
    if not url:
        return generate_mock_response(indicator, ioc_type) # Fallback for URLs right now
        
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(url, headers=headers, timeout=10.0)
            
            if response.status_code == 404:
                return ThreatIntelResponse(
                    indicator=indicator,
                    type=ioc_type,
                    malicious_score=0,
                    total_engines=0,
                    verdict="unknown",
                    categories=[],
                    last_analysis_date=datetime.now(timezone.utc).isoformat(),
                    provider="VirusTotal",
                    details={"message": "No data found"}
                )
                
            response.raise_for_status()
            data = response.json().get("data", {})
            attributes = data.get("attributes", {})
            stats = attributes.get("last_analysis_stats", {})
            
            malicious = stats.get("malicious", 0)
            suspicious = stats.get("suspicious", 0)
            total = sum(stats.values())
            
            verdict = "malicious" if malicious > 0 else ("suspicious" if suspicious > 0 else "clean")
            categories = list(attributes.get("categories", {}).values())
            
            return ThreatIntelResponse(
                indicator=indicator,
                type=ioc_type,
                malicious_score=malicious,
                total_engines=total,
                verdict=verdict,
                categories=list(set(categories))[:5],
                last_analysis_date=datetime.now(timezone.utc).isoformat(),
                provider="VirusTotal",
                details={
                    "country": attributes.get("country"),
                    "reputation": attributes.get("reputation", 0)
                }
            )
            
    except httpx.HTTPError as e:
        # Graceful fallback to mock on network error
        print(f"Error querying VirusTotal: {str(e)}")
        return generate_mock_response(indicator, ioc_type)
