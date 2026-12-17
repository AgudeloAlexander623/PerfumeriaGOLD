from datetime import datetime, timezone

from app.core.config import Settings
from app.core.errors import ValidationRuleError
from app.schemas.common import ValidationResponse
from app.schemas.flows import (
    AbandonedCartsQuery,
    CatalogQualityQuery,
    HealthCheckQuery,
    LowStockQuery,
    OrdersSummaryQuery,
)


# Servicio de validación: aplica reglas de negocio de seguridad/límites para consultas de automatización.
class AutomationValidationService:
    def __init__(self, settings: Settings):
        self.settings = settings

    # Método interno: construye la respuesta estándar de validación para un flujo.
    def _response(self, flow_id: str, query: dict, limits: dict) -> ValidationResponse:
        return ValidationResponse(
            flow_id=flow_id,
            validated_at=datetime.now(timezone.utc),
            query=query,
            limits=limits,
        )

    # Método A-01: valida la consulta de salud de servicios con objetivos permitidos.
    def validate_health_check(self, payload: HealthCheckQuery) -> ValidationResponse:
        return self._response(
            flow_id="A-01",
            query=payload.model_dump(),
            limits={"allowed_targets": ["gateway", "catalog", "orders", "security"]},
        )

    # Método A-02: valida consulta de stock bajo y aplica límite máximo configurado.
    def validate_low_stock(self, payload: LowStockQuery) -> ValidationResponse:
        if payload.limit > self.settings.max_page_limit:
            raise ValidationRuleError("limit exceeds configured maximum", "limit")
        return self._response(
            flow_id="A-02",
            query=payload.model_dump(),
            limits={"max_page_limit": self.settings.max_page_limit},
        )

    # Método A-03: valida resumen de pedidos y controla el rango máximo de fechas.
    def validate_orders_summary(self, payload: OrdersSummaryQuery) -> ValidationResponse:
        delta_days = (payload.date_to - payload.date_from).days
        if delta_days > self.settings.max_date_range_days:
            raise ValidationRuleError("date range exceeds configured maximum", "date_to")
        return self._response(
            flow_id="A-03",
            query=payload.model_dump(),
            limits={"max_date_range_days": self.settings.max_date_range_days},
        )

    # Método A-04: valida carritos abandonados aplicando límites de días y resultados.
    def validate_abandoned_carts(self, payload: AbandonedCartsQuery) -> ValidationResponse:
        if payload.inactive_days > self.settings.max_inactive_days:
            raise ValidationRuleError("inactive_days exceeds configured maximum", "inactive_days")
        if payload.limit > self.settings.max_page_limit:
            raise ValidationRuleError("limit exceeds configured maximum", "limit")
        return self._response(
            flow_id="A-04",
            query=payload.model_dump(),
            limits={
                "max_inactive_days": self.settings.max_inactive_days,
                "max_page_limit": self.settings.max_page_limit,
            },
        )

    # Método A-05: valida consulta de calidad de catálogo y respeta el límite configurado.
    def validate_catalog_quality(self, payload: CatalogQualityQuery) -> ValidationResponse:
        if payload.limit > self.settings.max_page_limit:
            raise ValidationRuleError("limit exceeds configured maximum", "limit")
        return self._response(
            flow_id="A-05",
            query=payload.model_dump(),
            limits={"max_page_limit": self.settings.max_page_limit},
        )
