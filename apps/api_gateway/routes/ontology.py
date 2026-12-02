from fastapi import APIRouter, Depends

from apps.api_gateway.deps import get_db
from apps.api_gateway.schemas.ontology import (
    OntologyActionList,
    OntologyActionSimulateRequest,
    OntologyActionSimulateResponse,
    OntologyCompileRequest,
    OntologyCompileResponse,
    OntologyLinkList,
    OntologyObjectDetail,
    OntologyObjectList,
)
from apps.api_gateway.services.ontology_service import OntologyService

_GET_DB_DEPENDENCY = Depends(get_db)

router = APIRouter()


@router.post("/compile", response_model=OntologyCompileResponse)
def compile_ontology(body: OntologyCompileRequest, db=_GET_DB_DEPENDENCY):
    svc = OntologyService(db)
    return svc.compile_ontology(body.dict())


@router.get("/objects", response_model=OntologyObjectList)
def list_objects(db=_GET_DB_DEPENDENCY):
    svc = OntologyService(db)
    return {"objects": svc.list_objects()}


@router.get("/objects/{object_key}", response_model=OntologyObjectDetail)
def get_object(object_key: str, db=_GET_DB_DEPENDENCY):
    svc = OntologyService(db)
    return svc.get_object(object_key)


@router.get("/links", response_model=OntologyLinkList)
def list_links(db=_GET_DB_DEPENDENCY):
    svc = OntologyService(db)
    return {"links": svc.list_links()}


@router.get("/actions", response_model=OntologyActionList)
def list_actions(db=_GET_DB_DEPENDENCY):
    svc = OntologyService(db)
    return {"actions": svc.list_actions()}


@router.post("/actions/{action_type}/simulate", response_model=OntologyActionSimulateResponse)
def simulate_action(action_type: str, body: OntologyActionSimulateRequest, db=_GET_DB_DEPENDENCY):
    svc = OntologyService(db)
    return svc.simulate_action(action_type, body.dict())
