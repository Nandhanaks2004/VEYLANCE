from fastapi import APIRouter, HTTPException, Query
from typing import Optional

from backend.services.mitre import mitre_service

router = APIRouter()

@router.on_event("startup")
async def startup_event():
    # Load dataset into memory on startup
    mitre_service.load_dataset()

@router.get("/health")
def get_mitre_health():
    return mitre_service.get_health()

@router.get("/version")
def get_mitre_version():
    return mitre_service.metadata

from pydantic import BaseModel
from typing import List

class BatchRequest(BaseModel):
    attack_ids: List[str]

@router.post("/techniques/batch")
def get_techniques_batch(req: BatchRequest):
    results = []
    unique_ids = list(set(req.attack_ids))
    for attack_id in unique_ids:
        tech = mitre_service.get_technique(attack_id)
        if tech:
            results.append(tech)
    return {"results": results}

@router.get("/techniques/{attack_id}")
def get_technique(attack_id: str):
    tech = mitre_service.get_technique(attack_id)
    if not tech:
        raise HTTPException(status_code=404, detail="Technique not found")
    return tech

@router.get("/tactics/{attack_id}")
def get_tactic(attack_id: str):
    tactic = mitre_service.get_tactic(attack_id)
    if not tactic:
        raise HTTPException(status_code=404, detail="Tactic not found")
    return tactic

@router.get("/search")
def search_mitre(q: str = Query(..., description="Search query")):
    return mitre_service.search(q)

@router.get("/matrix")
def get_mitre_matrix():
    return {"matrix": mitre_service.get_matrix()}
