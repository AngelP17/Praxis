from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel

from apps.api_gateway.schemas.management import (
    ChangePasswordRequest,
    UserCreateRequest,
    UserUpdateRequest,
)
from apps.api_gateway.security import get_current_user, require_admin
from apps.api_gateway.services.auth_service import AuthService

_REQUIRE_ADMIN_DEPENDENCY = Depends(require_admin)
_GET_CURRENT_USER_DEPENDENCY = Depends(get_current_user)

router = APIRouter()


class LoginRequest(BaseModel):
    username: str
    password: str


class LoginResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: dict


class RefreshRequest(BaseModel):
    refresh_token: str


class RefreshResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: dict


@router.post("/login", response_model=LoginResponse)
def login(body: LoginRequest):
    payload = AuthService().login(body.username, body.password)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return payload


@router.post("/refresh", response_model=RefreshResponse)
def refresh(body: RefreshRequest):
    payload = AuthService().refresh_token(body.refresh_token)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    return payload


@router.post("/logout")
def logout(authorization: str | None = Header(default=None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.replace("Bearer ", "", 1)
        AuthService().revoke_token(token)
    return {"status": "success"}


@router.get("/me")
def get_me(authorization: str | None = Header(default=None)):
    if authorization is None or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.replace("Bearer ", "", 1)
    user = AuthService().current_user(token)
    if user is None:
        raise HTTPException(status_code=401, detail="Invalid token")
    return user


@router.get("/users")
def list_users(_: dict = _REQUIRE_ADMIN_DEPENDENCY):
    return AuthService().list_users()


@router.post("/users", status_code=201)
def create_user(body: UserCreateRequest, _: dict = _REQUIRE_ADMIN_DEPENDENCY):
    try:
        return AuthService().create_user(
            username=body.username,
            password=body.password,
            role=body.role,
            display_name=body.display_name,
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.put("/users/{username}")
def update_user(username: str, body: UserUpdateRequest, _: dict = _REQUIRE_ADMIN_DEPENDENCY):
    user = AuthService().update_user(
        username=username,
        password=body.password,
        role=body.role,
        display_name=body.display_name,
    )
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.delete("/users/{username}")
def delete_user(username: str, _: dict = _REQUIRE_ADMIN_DEPENDENCY):
    try:
        deleted = AuthService().delete_user(username)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    if not deleted:
        raise HTTPException(status_code=404, detail="User not found")
    return {"status": "success"}


@router.post("/change-password")
def change_password(
    body: ChangePasswordRequest,
    current_user: dict = _GET_CURRENT_USER_DEPENDENCY,
):
    try:
        AuthService().change_password(
            username=current_user["username"],
            current_password=body.current_password,
            new_password=body.new_password,
        )
    except PermissionError as error:
        raise HTTPException(status_code=401, detail=str(error)) from error
    except (LookupError, ValueError) as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    return {"status": "success"}
