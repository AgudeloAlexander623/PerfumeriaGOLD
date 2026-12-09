from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


# Clase de error: representa fallos de validación controlados dentro del validador.
class ValidationRuleError(ValueError):
    def __init__(self, message: str, field: str | None = None):
        super().__init__(message)
        self.message = message
        self.field = field


# Función de registro: configura manejadores de errores con respuestas JSON consistentes.
def register_exception_handlers(app: FastAPI) -> None:
    # Función interna: convierte errores de regla de validación en respuesta JSON uniforme.
    @app.exception_handler(ValidationRuleError)
    async def handle_validation_rule_error(_: Request, exc: ValidationRuleError) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={
                "error": {
                    "code": "validation_rule_error",
                    "message": exc.message,
                    "field": exc.field,
                }
            },
        )

    # Función interna: formatea errores de validación de FastAPI/Pydantic en un JSON claro.
    @app.exception_handler(RequestValidationError)
    async def handle_request_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        first = exc.errors()[0] if exc.errors() else {}
        location = first.get("loc", [])
        field = ".".join(str(item) for item in location if item != "body") or None
        return JSONResponse(
            status_code=422,
            content={
                "error": {
                    "code": "invalid_request",
                    "message": str(first.get("msg", "Invalid request")),
                    "field": field,
                }
            },
        )
