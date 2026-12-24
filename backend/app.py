"""Builds the FastAPI app: `uvicorn --factory backend.app:create_app`."""

from datetime import date

from fastapi import FastAPI

from backend.core.config import Settings, load_settings
from backend.core.db import make_engine, migration_conn
from backend.core.errors import install_error_handlers
from backend.core.frontend import serve_frontend
from backend.core.security import SecurityMiddleware
from backend.features.activities.routes import router as activities_router
from backend.features.assistant.routes import router as assistant_router
from backend.features.contacts.routes import router as contacts_router
from backend.features.dashboard.routes import router as dashboard_router
from backend.features.deals.routes import router as deals_router
from backend.features.organizations.routes import router as organizations_router
from backend.features.people.routes import router as people_router
from backend.features.stages.routes import router as stages_router
from backend.migrations import migrate
from backend.seed.generate import seed


def create_app(settings: Settings | None = None, seed_if_new: bool = True) -> FastAPI:
    settings = settings or load_settings()
    engine = make_engine(settings.database_url)
    with migration_conn(engine) as conn:
        is_new = migrate(conn)
        if is_new and seed_if_new:
            seed(conn, date.today())  # S5

    app = FastAPI(title="Accountable", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.engine = engine
    app.state.settings = settings
    install_error_handlers(app)
    app.add_middleware(SecurityMiddleware, settings=settings)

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
        people_router,
        assistant_router,
    ):
        app.include_router(router)
    if settings.frontend_dir:
        serve_frontend(app, settings.frontend_dir)
    return app
