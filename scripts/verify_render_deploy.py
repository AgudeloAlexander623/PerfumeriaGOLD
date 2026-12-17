#!/usr/bin/env python3
"""Verifica un despliegue real de PerfumesGOLD en Render (Fase 4/5).

Comprueba, sin escribir datos:
- /health de security, catalog, orders y gateway.
- JWKS de security y que incluya el `kid` configurado en .render-secrets/.
- Catálogo público a través del gateway (productos y paginación).
- Protección de rutas internas de catalog sin token (espera 403).
- Protección de rutas autenticadas del gateway sin token (espera 401).
- Cabecera CORS del gateway para el origen del frontend.
- Frontend estático y fallback SPA (/login).

Uso:
    scripts/verify_render_deploy.py
    scripts/verify_render_deploy.py --security-url https://... --frontend-url https://...
    scripts/verify_render_deploy.py --expect-products 30 --timeout 30 --retries 3

Las URLs y el `kid` esperado se toman de .render-secrets/state.json si existe;
los flags los sobrescriben. Los web free pueden tardar ~1 min en despertar:
el script reintenta ante 502/503/504 y errores de red.
"""
from __future__ import annotations

import argparse
import json
import ssl
import time
import urllib.error
import urllib.request
from collections.abc import Callable
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STATE_FILE = ROOT / ".render-secrets" / "state.json"

DEFAULT_URLS = {
    "security": "https://perfumes-security.onrender.com",
    "catalog": "https://perfumes-catalog.onrender.com",
    "orders": "https://perfumes-orders.onrender.com",
    "gateway": "https://perfumes-gateway.onrender.com",
    "frontend": "https://perfumes-frontend.onrender.com",
}
URL_FLAGS = {
    "security": "security_url",
    "catalog": "catalog_url",
    "orders": "orders_url",
    "gateway": "gateway_url",
    "frontend": "frontend_url",
}


class Response:
    def __init__(self, status: int, headers: dict[str, str], body: bytes) -> None:
        self.status = status
        self.headers = {key.lower(): value for key, value in headers.items()}
        self.body = body

    @property
    def text(self) -> str:
        return self.body.decode("utf-8", errors="replace")

    def json(self) -> object:
        return json.loads(self.text)


def http_request(
    url: str,
    *,
    method: str = "GET",
    headers: dict[str, str] | None = None,
    timeout: float = 20.0,
    retries: int = 3,
) -> Response:
    request_headers = {"User-Agent": "perfumesgold-render-verify/1.0"}
    if headers:
        request_headers.update(headers)

    last_error: Exception | None = None
    for attempt in range(retries + 1):
        request = urllib.request.Request(url, method=method, headers=request_headers)
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return Response(response.status, dict(response.headers), response.read())
        except urllib.error.HTTPError as error:
            body = error.read()
            if error.code in (502, 503, 504) and attempt < retries:
                time.sleep(3)
                continue
            return Response(error.code, dict(error.headers), body)
        except (urllib.error.URLError, TimeoutError, OSError, ssl.SSLError) as error:
            last_error = error
            if attempt < retries:
                time.sleep(3)
                continue
    raise RuntimeError(f"No se pudo conectar con {url}: {last_error}")


def json_ok(response: Response, label: str) -> object:
    if response.status != 200:
        raise AssertionError(f"{label}: HTTP {response.status} (esperado 200)")
    try:
        return response.json()
    except json.JSONDecodeError as exc:
        raise AssertionError(f"{label}: respuesta no es JSON válido") from exc


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    for flag in URL_FLAGS.values():
        parser.add_argument(f"--{flag.replace('_', '-')}", dest=flag)
    parser.add_argument("--timeout", type=float, default=20.0, help="timeout HTTP en segundos")
    parser.add_argument("--retries", type=int, default=3, help="reintentos ante cold start/red")
    parser.add_argument(
        "--expect-products",
        type=int,
        default=30,
        help="total mínimo de productos en el catálogo (0 = no exigir)",
    )
    args = parser.parse_args()

    state: dict = {}
    if STATE_FILE.is_file():
        try:
            state = json.loads(STATE_FILE.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            state = {}

    urls = dict(DEFAULT_URLS)
    if isinstance(state.get("urls"), dict):
        urls.update({key: str(value) for key, value in state["urls"].items() if value})
    for name, flag in URL_FLAGS.items():
        override = getattr(args, flag)
        if override:
            urls[name] = override.strip().rstrip("/")

    expected_kid = state.get("jwt_key_id") if isinstance(state.get("jwt_key_id"), str) else None
    results: list[tuple[bool, str, str]] = []

    def check(label: str, fn) -> None:
        try:
            detail = fn()
            results.append((True, label, detail or ""))
        except Exception as exc:  # noqa: BLE001 - se reporta cada fallo sin abortar
            results.append((False, label, str(exc)))

    def security_health() -> str:
        body = json_ok(
            http_request(
                f"{urls['security']}/health",
                timeout=args.timeout,
                retries=args.retries,
            ),
            "security /health",
        )
        assert isinstance(body, dict) and body.get("status") == "ok", (
            f"respuesta inesperada: {body!r}"
        )
        return f"status={body.get('status')}"

    def security_jwks() -> str:
        body = json_ok(
            http_request(
                f"{urls['security']}/.well-known/jwks.json",
                timeout=args.timeout,
                retries=args.retries,
            ),
            "security JWKS",
        )
        assert isinstance(body, dict) and isinstance(body.get("keys"), list), (
            "JWKS sin lista 'keys'"
        )
        keys = body["keys"]
        assert keys, "JWKS no publica ninguna clave"
        for key in keys:
            assert isinstance(key, dict), "clave JWK inválida"
            for field in ("kty", "kid", "n", "e"):
                assert key.get(field), f"clave JWK sin campo {field}"
        kids = [str(key["kid"]) for key in keys]
        if expected_kid:
            assert expected_kid in kids, (
                "el kid del JWKS no coincide con .render-secrets/state.json"
            )
        return f"{len(keys)} clave(s), kid={'coincide' if expected_kid else 'sin verificar'}"

    def service_health(name: str) -> Callable[[], str]:
        def inner() -> str:
            body = json_ok(
                http_request(
                    f"{urls[name]}/health",
                    timeout=args.timeout,
                    retries=args.retries,
                ),
                f"{name} /health",
            )
            assert isinstance(body, dict) and body.get("status") == "ok", (
                f"respuesta inesperada: {body!r}"
            )
            return f"status={body.get('status')}"

        return inner

    def catalog_internal_guard() -> str:
        response = http_request(
            f"{urls['catalog']}/internal/v1/presentations"
            "?ids=00000000-0000-0000-0000-000000000000",
            timeout=args.timeout,
            retries=args.retries,
        )
        assert response.status == 403, (
            f"HTTP {response.status} (esperado 403 sin x-internal-token)"
        )
        return "403 sin token interno"

    def gateway_products() -> str:
        body = json_ok(
            http_request(
                f"{urls['gateway']}/api/v1/products?pageSize=100",
                timeout=args.timeout,
                retries=args.retries,
            ),
            "gateway productos",
        )
        assert isinstance(body, dict), "respuesta de productos inválida"
        data = body.get("data")
        pagination = body.get("pagination")
        assert isinstance(data, list), "falta la lista 'data'"
        assert isinstance(pagination, dict), "falta 'pagination'"
        total = pagination.get("total")
        assert isinstance(total, int), "pagination.total inválido"
        if args.expect_products > 0:
            assert total >= args.expect_products, (
                f"pagination.total={total} (esperado >= {args.expect_products})"
            )
            assert len(data) >= min(args.expect_products, 100), (
                f"la página trae {len(data)} productos"
            )
        return f"total={total}, en página={len(data)}"

    def gateway_auth_guard() -> str:
        response = http_request(
            f"{urls['gateway']}/api/v1/cart",
            timeout=args.timeout,
            retries=args.retries,
        )
        assert response.status == 401, (
            f"HTTP {response.status} (esperado 401 sin Bearer token)"
        )
        return "401 sin token"

    def gateway_cors() -> str:
        response = http_request(
            f"{urls['gateway']}/api/v1/products?pageSize=1",
            headers={"Origin": urls["frontend"]},
            timeout=args.timeout,
            retries=args.retries,
        )
        assert response.status == 200, f"HTTP {response.status} (esperado 200)"
        allowed = response.headers.get("access-control-allow-origin")
        assert allowed == urls["frontend"], (
            f"access-control-allow-origin={allowed!r} "
            f"(esperado {urls['frontend']!r})"
        )
        return f"origen permitido={allowed}"

    def frontend_root() -> str:
        response = http_request(
            f"{urls['frontend']}/",
            timeout=args.timeout,
            retries=args.retries,
        )
        assert response.status == 200, f"HTTP {response.status} (esperado 200)"
        content_type = response.headers.get("content-type", "")
        assert "text/html" in content_type, f"content-type inesperado: {content_type}"
        assert 'id="root"' in response.text, "HTML sin <div id='root'>"
        return "HTML con #root"

    def frontend_spa_route() -> str:
        response = http_request(
            f"{urls['frontend']}/login",
            timeout=args.timeout,
            retries=args.retries,
        )
        assert response.status == 200, f"HTTP {response.status} (esperado 200)"
        assert 'id="root"' in response.text, "fallback SPA no devolvió index.html"
        return "/login devuelve index.html"

    print("Verificando despliegue en Render:")
    for name in ("security", "catalog", "orders", "gateway", "frontend"):
        print(f"  {name}: {urls[name]}")
    print()

    check("security /health", security_health)
    check("security JWKS (.well-known/jwks.json)", security_jwks)
    check("catalog /health", service_health("catalog"))
    check("orders /health", service_health("orders"))
    check("catalog /internal/* protegido", catalog_internal_guard)
    check("gateway /health", service_health("gateway"))
    check("gateway catálogo con productos", gateway_products)
    check("gateway /api/v1/cart protegido", gateway_auth_guard)
    check("gateway CORS para frontend", gateway_cors)
    check("frontend /", frontend_root)
    check("frontend fallback SPA", frontend_spa_route)

    for ok, label, detail in results:
        icon = "OK   " if ok else "FALLA"
        suffix = f" -> {detail}" if detail else ""
        print(f"[{icon}] {label}{suffix}")

    failures = [item for item in results if not item[0]]
    print()
    if failures:
        print(f"Resultado: {len(results) - len(failures)}/{len(results)} OK; "
              f"{len(failures)} fallo(s).")
        raise SystemExit(1)
    print(f"Resultado: {len(results)}/{len(results)} OK. Despliegue verificado.")


if __name__ == "__main__":
    main()
