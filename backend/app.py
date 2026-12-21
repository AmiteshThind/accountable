"""Builds the FastAPI app: `uvicorn --factory backend.app:create_app`."""

from datetime import date

from fastapi import FastAPI

from backend.core.config import Settings, load_settings
from backend.core.db import make_engine
from backend.core.errors import install_error_handlers
from backend.core.schema import metadata
from backend.core.security import SecurityMiddleware
from backend.features.activities.routes import router as activities_router
from backend.features.contacts.routes import router as contacts_router
from backend.features.dashboard.routes import router as dashboard_router
from backend.features.deals.routes import router as deals_router
from backend.features.organizations.routes import router as organizations_router
from backend.features.stages.routes import router as stages_router


def create_app(settings: Settings | None = None, seed_if_new: bool = True) -> FastAPI:
    settings = settings or load_settings()
    is_new = not settings.db_path.exists()
    engine = make_engine(settings.db_path)
    metadata.create_all(engine)
    if is_new and seed_if_new:
        # S5: a brand-new database gets the sample data.
        from backend.seed.generate import seed_database

        seed_database(engine, date.today())

    app = FastAPI(title="Accountable", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.engine = engine
    app.state.settings = settings
    install_error_handlers(app)
    app.add_middleware(SecurityMiddleware)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    for router in (
        organizations_router,
        contacts_router,
        deals_router,
        activities_router,
        dashboard_router,
        stages_router,
    ):
        app.include_router(router)
    return app
