from fastapi import FastAPI

from app.api.routes import router
from app.core.config import get_settings
from app.core.errors import register_exception_handlers
from app.services.validation_service import AutomationValidationService


# Función factory: crea la app FastAPI y registra dependencias del validador de automatización.
def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title=settings.app_name)
    app.state.settings = settings
    app.state.validation_service = AutomationValidationService(settings)
    register_exception_handlers(app)
    app.include_router(router)
    return app


app = create_app()
