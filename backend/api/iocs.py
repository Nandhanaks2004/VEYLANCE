from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from backend.core.database import get_db
from backend.models import iocs
from backend.schemas.iocs import IOCSchema, ThreatIntelligenceSchema

router = APIRouter()

@router.get("", response_model=List[IOCSchema])
def get_iocs(limit: int = 100, db: Session = Depends(get_db)):
    iocs_list = db.query(iocs.IOC).order_by(iocs.IOC.last_seen.desc()).limit(limit).all()
    return iocs_list

@router.get("/ti/{ioc_value}", response_model=ThreatIntelligenceSchema)
def get_ti(ioc_value: str, db: Session = Depends(get_db)):
    ti = db.query(iocs.ThreatIntelligence).filter(iocs.ThreatIntelligence.ioc_value == ioc_value).first()
    if not ti:
        raise HTTPException(status_code=404, detail="TI not found for this IOC")
    return ti
