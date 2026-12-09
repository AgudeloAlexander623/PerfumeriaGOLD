from datetime import date

from pydantic import Field, field_validator, model_validator

from app.schemas.common import StrictSchema


# Esquema base de flujo: define campos comunes para consultas de automatización de solo lectura.
class FlowQueryBase(StrictSchema):
    requested_by: str = Field(min_length=3, max_length=80, pattern=r"^[a-zA-Z0-9_.-]+$")
    trace_id: str | None = Field(default=None, min_length=3, max_length=100)


# Esquema A-01: valida parámetros para chequeo de salud de servicios sin efectos secundarios.
class HealthCheckQuery(FlowQueryBase):
    targets: list[str] = Field(min_length=1, max_length=4)

    @field_validator("targets")
    @classmethod
    def validate_targets(cls, value: list[str]) -> list[str]:
        allowed = {"gateway", "catalog", "orders", "security"}
        normalized = [item.lower().strip() for item in value]
        invalid = [item for item in normalized if item not in allowed]
        if invalid:
            raise ValueError(f"invalid targets: {', '.join(sorted(set(invalid)))}")
        if len(set(normalized)) != len(normalized):
            raise ValueError("targets must be unique")
        return normalized


# Esquema A-02: valida consulta de stock bajo con umbral y límite de resultados.
class LowStockQuery(FlowQueryBase):
    threshold: int = Field(ge=0, le=1000)
    limit: int = Field(default=50, ge=1, le=500)


# Esquema A-03: valida rango de fechas para resumen agregado de pedidos.
class OrdersSummaryQuery(FlowQueryBase):
    date_from: date
    date_to: date
    status: str | None = Field(default=None, pattern=r"^[a-z_]{3,30}$")

    @model_validator(mode="after")
    def validate_date_range(self) -> "OrdersSummaryQuery":
        if self.date_to < self.date_from:
            raise ValueError("date_to must be greater than or equal to date_from")
        return self


# Esquema A-04: valida consulta de carritos inactivos por días y límite de registros.
class AbandonedCartsQuery(FlowQueryBase):
    inactive_days: int = Field(ge=1, le=3650)
    limit: int = Field(default=100, ge=1, le=500)


# Esquema A-05: valida filtros para reporte de calidad de catálogo sin exponer datos sensibles.
class CatalogQualityQuery(FlowQueryBase):
    include_missing_image: bool = True
    include_missing_price: bool = True
    include_missing_stock: bool = True
    limit: int = Field(default=100, ge=1, le=500)

    @model_validator(mode="after")
    def validate_flags(self) -> "CatalogQualityQuery":
        if not any([self.include_missing_image, self.include_missing_price, self.include_missing_stock]):
            raise ValueError("at least one include_missing_* flag must be true")
        return self
