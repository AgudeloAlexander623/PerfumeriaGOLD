from fastapi import APIRouter, Depends, Request

from app.schemas.common import ValidationResponse
from app.schemas.flows import (
    AbandonedCartsQuery,
    CatalogQualityQuery,
    HealthCheckQuery,
    LowStockQuery,
    OrdersSummaryQuery,
)
from app.services.validation_service import AutomationValidationService

router = APIRouter(prefix="/api/v1/automation/validate", tags=["automation-validation"])


# Función de dependencia: obtiene el servicio de validación configurado en la aplicación.
def get_validation_service(request: Request) -> AutomationValidationService:
    return request.app.state.validation_service


# Endpoint de salud: confirma que el validador está activo sin consultar servicios externos.
@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "automation-validator"}


# Endpoint A-01: valida la consulta de estado de servicios para automatización.
@router.post("/health-check", response_model=ValidationResponse)
def validate_health_check(
    payload: HealthCheckQuery,
    service: AutomationValidationService = Depends(get_validation_service),
) -> ValidationResponse:
    return service.validate_health_check(payload)


# Endpoint A-02: valida la consulta de productos con bajo stock.
@router.post("/low-stock", response_model=ValidationResponse)
def validate_low_stock(
    payload: LowStockQuery,
    service: AutomationValidationService = Depends(get_validation_service),
) -> ValidationResponse:
    return service.validate_low_stock(payload)


# Endpoint A-03: valida la consulta de resumen agregado de pedidos.
@router.post("/orders-summary", response_model=ValidationResponse)
def validate_orders_summary(
    payload: OrdersSummaryQuery,
    service: AutomationValidationService = Depends(get_validation_service),
) -> ValidationResponse:
    return service.validate_orders_summary(payload)


# Endpoint A-04: valida la consulta de carritos abandonados.
@router.post("/abandoned-carts", response_model=ValidationResponse)
def validate_abandoned_carts(
    payload: AbandonedCartsQuery,
    service: AutomationValidationService = Depends(get_validation_service),
) -> ValidationResponse:
    return service.validate_abandoned_carts(payload)


# Endpoint A-05: valida la consulta de calidad de catálogo.
@router.post("/catalog-quality", response_model=ValidationResponse)
def validate_catalog_quality(
    payload: CatalogQualityQuery,
    service: AutomationValidationService = Depends(get_validation_service),
) -> ValidationResponse:
    return service.validate_catalog_quality(payload)

# Funcion para obtener el router de FastAPI, que se puede incluir en la aplicacion por medio de include_router
def get_router() -> APIRouter:
    return router

#creo un validador con un IF para poder saber si get_router() funciona correctamente, si se ejecuta el archivo directamente, se levanta un servidor uvicorn para probar los endpoints
if get_router():
    print("El router se ha creado correctamente.")
else:
    print("Error al crear el router.")

# Si se ejecuta el archivo directamente, se levanta un servidor uvicorn para probar los endpoints
if __name__ == "__main__":
    import uvicorn

    uvicorn.run( "app.api.routes:router", host="0.0.0.0", port=8000, reload=True)


#creamos una clase CustomRouter que hereda de APIRouter y agrega un atributo y un método personalizado
class CustomRouter( APIRouter ):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.custom_attribute = "This is a custom attribute"

    def custom_method(self):
        return "This is a custom method"

    try:
        # Intentar acceder al atributo custom_attribute
        print("Custom attribute:", self.custom_attribute)
        # Intentar llamar al método custom_method
        print("Custom method output:", self.custom_method())
    except AttributeError as e:
        print("Error accessing custom attribute or method:", e)

