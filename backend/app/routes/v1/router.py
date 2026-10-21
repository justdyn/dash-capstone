from fastapi import APIRouter

from app.routes.v1 import aggregates, auth, imports, mapping, users

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(imports.router)
api_router.include_router(mapping.router)
api_router.include_router(aggregates.router)
