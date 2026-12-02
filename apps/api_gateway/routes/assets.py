from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from apps.api_gateway.deps import get_db
from apps.api_gateway.services.asset_service import AssetService

_GET_DB_DEPENDENCY = Depends(get_db)

router = APIRouter()


@router.get("/")
def list_assets(db: Session = _GET_DB_DEPENDENCY):
    service = AssetService(db)
    return service.list_assets()


@router.get("/{asset_id}")
def get_asset(asset_id: int, db: Session = _GET_DB_DEPENDENCY):
    service = AssetService(db)
    asset = service.get_asset(asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    return asset
