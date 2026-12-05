from fastapi import APIRouter

from app.routes.v1 import aggregates, auth, catalog, curriculum_map, exports, followups, imports, users

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(imports.router)
api_router.include_router(aggregates.router)
api_router.include_router(catalog.router)
api_router.include_router(followups.router)
api_router.include_router(exports.router)
api_router.include_router(curriculum_map.router)
