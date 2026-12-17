from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


# Esquema base: aplica configuración común y estricta para modelos de entrada/salida.
class StrictSchema(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


# Esquema de error: representa un error de validación o solicitud en formato uniforme.
class ErrorDetail(StrictSchema):
    code: str
    message: str
    field: str | None = None


# Esquema de respuesta: envuelve resultados validados con metadatos de auditoría básica.
class ValidationResponse(StrictSchema):
    flow_id: str
    status: str = "validated"
    validated_at: datetime
    query: dict[str, Any]
    limits: dict[str, Any] = Field(default_factory=dict)
