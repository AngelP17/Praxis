from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from apps.api_gateway.deps import get_db
from apps.api_gateway.schemas.management import (
    AssigneeCreateRequest,
    CategoryCreateRequest,
    CategoryUpdateRequest,
    LabelCreateRequest,
)
from apps.api_gateway.security import get_current_user, require_admin
from apps.api_gateway.services.catalog_service import CatalogService

_GET_DB_DEPENDENCY = Depends(get_db)
_GET_CURRENT_USER_DEPENDENCY = Depends(get_current_user)
_REQUIRE_ADMIN_DEPENDENCY = Depends(require_admin)

router = APIRouter()


@router.get("/categories")
def list_categories(db: Session = _GET_DB_DEPENDENCY, _: dict = _GET_CURRENT_USER_DEPENDENCY):
    return CatalogService(db).list_categories(active_only=True)


@router.post("/categories", status_code=201)
def create_category(
    body: CategoryCreateRequest,
    db: Session = _GET_DB_DEPENDENCY,
    _: dict = _REQUIRE_ADMIN_DEPENDENCY,
):
    try:
        return CatalogService(db).create_category(body.name, body.color, body.icon)
    except Exception as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.put("/categories/{category_id}")
def update_category(
    category_id: int,
    body: CategoryUpdateRequest,
    db: Session = _GET_DB_DEPENDENCY,
    _: dict = _REQUIRE_ADMIN_DEPENDENCY,
):
    category = CatalogService(db).update_category(category_id, body.model_dump(exclude_unset=True))
    if category is None:
        raise HTTPException(status_code=404, detail="Category not found")
    return category


@router.delete("/categories/{category_id}")
def delete_category(
    category_id: int,
    db: Session = _GET_DB_DEPENDENCY,
    _: dict = _REQUIRE_ADMIN_DEPENDENCY,
):
    deleted = CatalogService(db).delete_category(category_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Category not found")
    return {"status": "success"}


@router.get("/labels")
def list_labels(db: Session = _GET_DB_DEPENDENCY, _: dict = _GET_CURRENT_USER_DEPENDENCY):
    return CatalogService(db).list_labels()


@router.post("/labels", status_code=201)
def create_label(
    body: LabelCreateRequest,
    db: Session = _GET_DB_DEPENDENCY,
    _: dict = _REQUIRE_ADMIN_DEPENDENCY,
):
    try:
        return CatalogService(db).create_label(body.name, body.color)
    except Exception as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.delete("/labels/{label_id}")
def delete_label(
    label_id: int,
    db: Session = _GET_DB_DEPENDENCY,
    _: dict = _REQUIRE_ADMIN_DEPENDENCY,
):
    CatalogService(db).delete_label(label_id)
    return {"status": "success"}


@router.get("/assignees")
def list_assignees(db: Session = _GET_DB_DEPENDENCY, _: dict = _GET_CURRENT_USER_DEPENDENCY):
    return CatalogService(db).get_options()["assignees"]


@router.post("/assignees", status_code=201)
def create_assignee(
    body: AssigneeCreateRequest,
    db: Session = _GET_DB_DEPENDENCY,
    _: dict = _REQUIRE_ADMIN_DEPENDENCY,
):
    try:
        return CatalogService(db).create_assignee(body.display_name)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.delete("/assignees")
def delete_assignee(
    display_name: str = Query(...),
    db: Session = _GET_DB_DEPENDENCY,
    _: dict = _REQUIRE_ADMIN_DEPENDENCY,
):
    try:
        CatalogService(db).delete_assignee(display_name)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    return {"status": "success"}


@router.get("/options")
def get_options(db: Session = _GET_DB_DEPENDENCY, _: dict = _GET_CURRENT_USER_DEPENDENCY):
    return CatalogService(db).get_options()
