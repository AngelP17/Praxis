from fastapi import APIRouter, Depends

from apps.api_gateway.deps import get_db
from apps.api_gateway.schemas.discovery import DiscoveryRequest, DiscoveryResponse
from apps.api_gateway.services.discovery_service import DiscoveryService

_GET_DB_DEPENDENCY = Depends(get_db)

router = APIRouter()


@router.post("/discover", response_model=DiscoveryResponse)
def discover_customer_signals(body: DiscoveryRequest, db=_GET_DB_DEPENDENCY):
    svc = DiscoveryService(db)
    return svc.discover(body.dict())
