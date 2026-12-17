#!/usr/bin/env python3
"""Chequeo previo al despliegue en Render (Fase 5).

Revisa, sin modificar archivos ni desplegar:
- Que `render.yaml` cumpla la Opción A ($0): 1 Postgres free, 4 web free y el
  frontend como static site, con las variables `sync: false` esperadas.
- Que las imágenes backend usen un tag inmutable `sha-<commit>` existente y que
  el código backend no haya cambiado desde ese commit (si no, hay que re-fijar).
- Que los secretos y `.env` de `.render-secrets/` estén completos y sean
  coherentes (JWT, token interno, URLs, SMTP y `DATABASE_URL`).
- Que exista `.render-db-url` con formato válido de External Database URL.
- Si los paquetes GHCR son públicos (consulta anónima) o si `render.yaml`
  declara credencial de registry; si son públicos, que el tag fijado exista.
- Que estén los artefactos de verificación y evidencia.

Uso:
    scripts/check_render_readiness.py
    scripts/check_render_readiness.py --allow-pending   # exit 0 si solo hay pendientes externos
    scripts/check_render_readiness.py --skip-network    # no consulta GHCR

Códigos de salida: 0 todo OK (o solo pendientes con --allow-pending), 1 si hay
pendientes o errores, 2 si hay errores.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import urllib.error
import urllib.parse as up
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
RENDER_YAML = ROOT / "render.yaml"
SCRIPTS_DIR = ROOT / "scripts"
GHCR_OWNER = "agudeloalexander623"
GHCR_PACKAGES = ("gateway", "catalog", "orders", "security", "frontend")
BACKEND_SERVICES = ("security", "catalog", "orders", "gateway")
EXPECTED_SERVICES = {
    "perfumes-security": ("web", "security"),
    "perfumes-catalog": ("web", "catalog"),
    "perfumes-orders": ("web", "orders"),
    "perfumes-gateway": ("web", "gateway"),
    "perfumes-frontend": ("static", "frontend"),
}
EXPECTED_SYNC_VARS = {
    "perfumes-security": {
        "DATABASE_URL",
        "JWT_PRIVATE_KEY",
        "JWT_PUBLIC_KEY",
        "JWT_KEY_ID",
        "CORS_ORIGINS",
        "SMTP_HOST",
        "SMTP_FROM_EMAIL",
        "SMTP_USERNAME",
        "SMTP_PASSWORD",
    },
    "perfumes-catalog": {"DATABASE_URL", "INTERNAL_SERVICE_TOKEN", "JWT_JWKS_URL"},
    "perfumes-orders": {
        "DATABASE_URL",
        "INTERNAL_SERVICE_TOKEN",
        "CATALOG_SERVICE_URL",
        "JWT_JWKS_URL",
    },
    "perfumes-gateway": {
        "CATALOG_SERVICE_URL",
        "ORDERS_SERVICE_URL",
        "SECURITY_SERVICE_URL",
        "CORS_ORIGINS",
        "INTERNAL_SERVICE_TOKEN",
        "JWT_JWKS_URL",
    },
    "perfumes-frontend": {"VITE_API_URL"},
}
EXPECTED_ARTIFACTS = (
    "docs/deploy-render.md",
    "docs/render-evidence.md",
    "scripts/init_render_db.py",
    "scripts/generate_render_secrets.py",
    "scripts/verify_render_deploy.py",
    "scripts/pin_ghcr_tags.py",
)
IMAGE_RE = re.compile(
    r"^ghcr\.io/agudeloalexander623/perfumes-(?P<service>[a-z]+):"
    r"sha-(?P<sha>[0-9a-f]{7,40})$"
)
PLACEHOLDER_MARKERS = ("REEMPLAZAR", "example.com", "TU_", "<", "CHANGE_ME")
BACKEND_PATHS = (
    "Backend",
    "microservices/security/security-service",
)


@dataclass
class CheckResult:
    name: str
    status: str  # OK | PENDIENTE | ERROR
    detail: str = ""
    subitems: list[str] = field(default_factory=list)


class Readiness:
    def __init__(self) -> None:
        self.results: list[CheckResult] = []
        self.render_data: dict | None = None
        self.images: dict[str, dict] = {}

    def add(
        self,
        name: str,
        status: str,
        detail: str = "",
        subitems: list[str] | None = None,
    ) -> None:
        self.results.append(
            CheckResult(name, status, detail, list(subitems or []))
        )

    # --- render.yaml -----------------------------------------------------
    def check_blueprint(self) -> None:
        if not RENDER_YAML.is_file():
            self.add("Blueprint Opción A", "ERROR", "no existe render.yaml")
            return
        try:
            data = yaml.safe_load(RENDER_YAML.read_text(encoding="utf-8"))
        except (OSError, yaml.YAMLError) as exc:
            self.add("Blueprint Opción A", "ERROR", f"YAML inválido: {exc}")
            return
        if not isinstance(data, dict):
            self.add("Blueprint Opción A", "ERROR", "render.yaml no es un objeto YAML")
            return

        problems: list[str] = []
        databases = data.get("databases")
        if not isinstance(databases, list) or len(databases) != 1:
            problems.append("debe existir exactamente 1 base (perfumes-db)")
        else:
            db = databases[0]
            if not isinstance(db, dict):
                problems.append("la base no es un objeto")
            else:
                if db.get("name") != "perfumes-db":
                    problems.append("la base debe llamarse perfumes-db")
                if db.get("plan") != "free":
                    problems.append("perfumes-db debe tener plan free")

        services = data.get("services")
        if not isinstance(services, list):
            problems.append("falta la lista services")
            services = []
        by_name = {
            service.get("name"): service
            for service in services
            if isinstance(service, dict) and service.get("name")
        }
        if set(by_name) != set(EXPECTED_SERVICES):
            problems.append(
                f"servicios esperados {sorted(EXPECTED_SERVICES)}, "
                f"encontrados {sorted(by_name)}"
            )

        for name, (expected_kind, short) in EXPECTED_SERVICES.items():
            service = by_name.get(name)
            if not isinstance(service, dict):
                continue
            if service.get("type") != "web":
                problems.append(f"{name}: type debe ser web")
            if expected_kind == "web":
                if service.get("plan") != "free":
                    problems.append(f"{name}: plan debe ser free")
                if service.get("runtime") != "image":
                    problems.append(f"{name}: runtime debe ser image")
                if service.get("healthCheckPath") != "/health":
                    problems.append(f"{name}: healthCheckPath debe ser /health")
                image = service.get("image")
                if not isinstance(image, dict) or not isinstance(
                    image.get("url"), str
                ):
                    problems.append(f"{name}: falta image.url")
                else:
                    self.images[short] = {
                        **image,
                        "url": image["url"],
                        "name": name,
                    }
            else:
                if service.get("runtime") != "static":
                    problems.append(f"{name}: runtime debe ser static")
                if service.get("rootDir") != "Frontend":
                    problems.append(f"{name}: rootDir debe ser Frontend")
                if service.get("staticPublishPath") != "./dist":
                    problems.append(f"{name}: staticPublishPath debe ser ./dist")
                if service.get("buildCommand") != "npm ci && npm run build":
                    problems.append(
                        f"{name}: buildCommand debe ser 'npm ci && npm run build'"
                    )
                routes = service.get("routes") or []
                if not any(
                    isinstance(route, dict)
                    and route.get("type") == "rewrite"
                    and route.get("source") == "/*"
                    and route.get("destination") == "/index.html"
                    for route in routes
                ):
                    problems.append(
                        f"{name}: falta rewrite /* -> /index.html"
                    )

            env_vars = service.get("envVars") or []
            sync_vars = {
                entry.get("key")
                for entry in env_vars
                if isinstance(entry, dict)
                and entry.get("sync") is False
            }
            expected_vars = EXPECTED_SYNC_VARS[name]
            missing_vars = sorted(expected_vars - sync_vars)
            if missing_vars:
                problems.append(
                    f"{name}: faltan variables sync:false {missing_vars}"
                )

        security = by_name.get("perfumes-security") or {}
        security_env = {
            entry.get("key"): entry.get("value")
            for entry in (security.get("envVars") or [])
            if isinstance(entry, dict)
        }
        if security_env.get("SMTP_PORT") != "2525":
            problems.append("perfumes-security: SMTP_PORT debe ser '2525'")
        if security_env.get("SMTP_SECURITY") != "starttls":
            problems.append(
                "perfumes-security: SMTP_SECURITY debe ser 'starttls'"
            )

        if problems:
            self.add(
                "Blueprint Opción A (render.yaml)",
                "ERROR",
                f"{len(problems)} problema(s)",
                problems,
            )
        else:
            self.render_data = data
            self.add(
                "Blueprint Opción A (render.yaml)",
                "OK",
                "1 base free, 4 web free, frontend static y variables sync:false completas",
            )

    # --- imágenes GHCR ---------------------------------------------------
    def check_images(self) -> None:
        if not self.images:
            self.add("Imágenes backend GHCR", "PENDIENTE", "sin imágenes que revisar")
            return

        problems: list[str] = []
        tags: set[str] = set()
        commits: set[str] = set()
        for short in BACKEND_SERVICES:
            image = self.images.get(short)
            if not image:
                problems.append(f"falta imagen para {short}")
                continue
            match = IMAGE_RE.match(image["url"])
            if not match or match.group("service") != short:
                problems.append(
                    f"{short}: imagen debe ser "
                    f"ghcr.io/{GHCR_OWNER}/perfumes-{short}:sha-<commit>"
                )
                continue
            tags.add(match.group("sha"))
            commits.add(match.group("sha"))

        if problems:
            self.add(
                "Imágenes backend GHCR",
                "ERROR",
                f"{len(problems)} problema(s)",
                problems,
            )
            return
        if len(commits) != 1:
            self.add(
                "Imágenes backend GHCR",
                "ERROR",
                "las 4 imágenes backend deben usar el mismo commit",
            )
            return

        pinned = next(iter(commits))
        self.pinned_tag = f"sha-{pinned}"
        git = self._git_available()
        if not git:
            self.add(
                "Imágenes backend GHCR",
                "OK",
                f"tag inmutable {self.pinned_tag} (sin git para verificar historial)",
            )
            return

        exists = self._git(["cat-file", "-e", f"{pinned}^{{commit}}"])
        if exists.returncode != 0:
            self.add(
                "Imágenes backend GHCR",
                "ERROR",
                f"el commit {pinned} del tag no existe en el repositorio",
            )
            return
        ancestor = self._git(["merge-base", "--is-ancestor", pinned, "origin/main"])
        if ancestor.returncode != 0:
            self.add(
                "Imágenes backend GHCR",
                "PENDIENTE",
                f"sha-{pinned} no es ancestro de origin/main; re-fija las imágenes",
            )
            return
        diff = self._git(
            ["diff", "--name-only", f"{pinned}..origin/main", "--", *BACKEND_PATHS]
        )
        if diff.returncode != 0:
            self.add(
                "Imágenes backend GHCR",
                "PENDIENTE",
                f"no se pudo comparar con origin/main: {diff.stderr.strip()}",
            )
            return
        changed = [line for line in diff.stdout.splitlines() if line.strip()]
        if changed:
            sample = ", ".join(changed[:3])
            more = f" (+{len(changed) - 3})" if len(changed) > 3 else ""
            self.add(
                "Imágenes backend GHCR",
                "PENDIENTE",
                f"el backend cambió desde {self.pinned_tag} ({sample}{more}); "
                "ejecuta scripts/pin_ghcr_tags.py",
            )
        else:
            self.add(
                "Imágenes backend GHCR",
                "OK",
                f"tag inmutable {self.pinned_tag} al día con origin/main (backend sin cambios)",
            )

    # --- secretos / variables -------------------------------------------
    def check_secrets(self) -> None:
        try:
            sys.path.insert(0, str(SCRIPTS_DIR))
            import generate_render_secrets as secrets  # type: ignore
        except Exception as exc:  # noqa: BLE001
            self.add(
                "Secretos y .env de Render",
                "ERROR",
                f"no se pudo importar generate_render_secrets.py: {exc}",
            )
            return

        if not secrets.STATE_FILE.is_file():
            self.add(
                "Secretos y .env de Render",
                "PENDIENTE",
                "no existe .render-secrets/state.json; ejecuta "
                "scripts/generate_render_secrets.py",
            )
            return
        try:
            state, _ = secrets.load_state(rotate=False)
        except SystemExit as exc:
            self.add(
                "Secretos y .env de Render",
                "ERROR",
                f"state.json inválido (código {exc.code})",
            )
            return

        try:
            base_db_url, _ = secrets.read_database_url(None, state, persist=False)
            db_urls = secrets.derive_database_urls(base_db_url)
        except SystemExit as exc:
            self.add(
                "Base de datos externa (.render-db-url)",
                "ERROR",
                "RENDER_DATABASE_URL/.render-db-url inválida o con formato incorrecto",
            )
            db_urls = {
                "security": "postgresql+asyncpg://REEMPLAZAR",
                "catalog": "postgresql://REEMPLAZAR",
                "orders": "postgresql://REEMPLAZAR",
            }
        else:
            if not base_db_url:
                self.add(
                    "Base de datos externa (.render-db-url)",
                    "PENDIENTE",
                    "falta la External Database URL de perfumes-db en .render-db-url",
                )
            elif any(
                marker in base_db_url for marker in PLACEHOLDER_MARKERS
            ):
                self.add(
                    "Base de datos externa (.render-db-url)",
                    "ERROR",
                    "la URL de la base contiene un marcador de ejemplo",
                )
            else:
                parsed = up.urlsplit(base_db_url)
                if parsed.hostname in ("localhost", "db", "127.0.0.1"):
                    self.add(
                        "Base de datos externa (.render-db-url)",
                        "ERROR",
                        "la URL apunta a una base local, no a la External Database URL de Render",
                    )
                else:
                    self.add(
                        "Base de datos externa (.render-db-url)",
                        "OK",
                        f"host {parsed.hostname} (las 3 URLs se derivan en generate_render_secrets.py)",
                    )

        issues = secrets.validate(state, db_urls)
        env_files = secrets.build_env_files(state, db_urls)
        for service, content in env_files.items():
            target = secrets.SECRETS_DIR / f"{service}.env"
            if not target.is_file() or target.read_text(encoding="utf-8") != content:
                issues.append(
                    f"Archivos .env desactualizados: {service}. "
                    "Vuelve a ejecutar el generador."
                )

        if issues:
            pending = [
                issue
                for issue in issues
                if any(
                    marker in issue
                    for marker in (
                        "Falta",
                        "Faltan",
                        "vacíos",
                        "desactualizados",
                    )
                )
            ]
            errors = [issue for issue in issues if issue not in pending]
            status = "ERROR" if errors else "PENDIENTE"
            ordered = errors + pending
            self.add(
                "Secretos y .env de Render",
                status,
                f"{len(ordered)} punto(s): {ordered[0]}",
                ordered,
            )
        else:
            self.add(
                "Secretos y .env de Render",
                "OK",
                "claves JWT, kid, token interno, SMTP y los 5 .env son coherentes",
            )

    # --- GHCR ------------------------------------------------------------
    def check_ghcr_callable(self, *, skip_network: bool) -> None:
        creds_services = [
            short
            for short in BACKEND_SERVICES
            if isinstance(self.images.get(short, {}).get("creds"), dict)
        ]
        use_creds = len(creds_services) == len(BACKEND_SERVICES)
        if skip_network:
            status = "OK" if use_creds else "PENDIENTE"
            detail = (
                "render.yaml usa credencial de registry (no verificada aquí)"
                if use_creds
                else "consulta omitida (--skip-network)"
            )
            self.add("Acceso a paquetes GHCR", status, detail)
            return

        public: list[str] = []
        private: list[str] = []
        failures: list[str] = []
        tag_errors: list[str] = []
        pinned_tag = getattr(self, "pinned_tag", None)
        for package in GHCR_PACKAGES:
            url = (
                f"https://ghcr.io/v2/{GHCR_OWNER}/perfumes-{package}/tags/list"
            )
            request = urllib.request.Request(
                url,
                headers={"User-Agent": "perfumesgold-render-readiness/1.0"},
            )
            try:
                with urllib.request.urlopen(request, timeout=8) as response:
                    status = response.status
                    body = response.read()
            except urllib.error.HTTPError as exc:
                status = exc.code
                body = b""
            except (urllib.error.URLError, TimeoutError, OSError) as exc:
                failures.append(f"{package}: {exc}")
                continue

            if status == 200:
                public.append(package)
                if package in BACKEND_SERVICES and pinned_tag:
                    try:
                        tags = json.loads(body.decode("utf-8")).get("tags") or []
                    except (json.JSONDecodeError, UnicodeDecodeError):
                        tag_errors.append(
                            f"{package}: respuesta de tags ilegible"
                        )
                        continue
                    if pinned_tag not in tags:
                        tag_errors.append(
                            f"{package}: falta el tag {pinned_tag} en GHCR"
                        )
            elif status == 401:
                private.append(package)
            else:
                failures.append(f"{package}: HTTP {status}")

        if failures:
            self.add(
                "Acceso a paquetes GHCR",
                "ERROR",
                f"{len(failures)} consulta(s) fallaron",
                failures + tag_errors,
            )
            return
        if tag_errors:
            self.add(
                "Acceso a paquetes GHCR",
                "ERROR",
                f"{len(tag_errors)} problema(s) de tags",
                tag_errors,
            )
            return
        if not private:
            self.add(
                "Acceso a paquetes GHCR",
                "OK",
                f"{len(public)}/5 paquetes públicos y tag fijado presente en backend",
            )
            return
        if use_creds:
            self.add(
                "Acceso a paquetes GHCR",
                "OK",
                f"{len(public)}/5 públicos; {len(private)} privados con credencial "
                "declarada en render.yaml (verifica la credencial en Render)",
            )
            return
        self.add(
            "Acceso a paquetes GHCR",
            "PENDIENTE",
            f"{len(private)}/5 paquetes privados (HTTP 401): publícalos en GitHub "
            "→ Packages o configura la credencial ghcr-perfumes en Render y descomenta creds",
        )

    # --- artefactos ------------------------------------------------------
    def check_artifacts(self) -> None:
        missing = [
            path
            for path in EXPECTED_ARTIFACTS
            if not (ROOT / path).is_file()
        ]
        if missing:
            self.add(
                "Runbook, verificador y evidencias",
                "ERROR",
                f"faltan archivos: {', '.join(missing)}",
            )
        else:
            self.add(
                "Runbook, verificador y evidencias",
                "OK",
                "deploy-render.md, render-evidence.md y los 4 scripts presentes",
            )

    # --- utilidades ------------------------------------------------------
    @staticmethod
    def _git_available() -> bool:
        result = subprocess.run(
            ["git", "-C", str(ROOT), "rev-parse", "--is-inside-work-tree"],
            capture_output=True,
            text=True,
        )
        return result.returncode == 0 and result.stdout.strip() == "true"

    @staticmethod
    def _git(args: list[str]) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            ["git", "-C", str(ROOT), *args],
            capture_output=True,
            text=True,
        )

    def run(self, *, skip_network: bool) -> None:
        self.check_blueprint()
        self.check_images()
        self.check_secrets()
        self.check_ghcr_callable(skip_network=skip_network)
        self.check_artifacts()

    def print_report(self) -> tuple[int, int, int]:
        icons = {"OK": "OK   ", "PENDIENTE": "PEND ", "ERROR": "ERROR"}
        print("Chequeo previo al despliegue en Render (Fase 5):\n")
        for result in self.results:
            line = f"[{icons[result.status]}] {result.name}"
            if result.detail:
                line += f" -> {result.detail}"
            print(line)
            for item in result.subitems:
                print(f"         - {item}")
        ok = sum(result.status == "OK" for result in self.results)
        pending = sum(result.status == "PENDIENTE" for result in self.results)
        errors = sum(result.status == "ERROR" for result in self.results)
        print()
        print(
            f"Resultado: {ok} OK, {pending} pendiente(s), {errors} error(es)."
        )
        return ok, pending, errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--allow-pending",
        action="store_true",
        help="termina con 0 si solo hay pendientes externos (sin errores)",
    )
    parser.add_argument(
        "--skip-network",
        action="store_true",
        help="no consulta GHCR (útil sin internet)",
    )
    args = parser.parse_args()

    readiness = Readiness()
    readiness.run(skip_network=args.skip_network)
    _, pending, errors = readiness.print_report()

    if errors:
        return 2
    if pending:
        if args.allow_pending:
            print("Solo hay pendientes externos; continúa cuando los completes.")
            return 0
        print(
            "Aún no está listo: completa los pendientes o usa --allow-pending "
            "para ignorarlos temporalmente."
        )
        return 1
    print("Listo: aplica el Blueprint, inicializa la base y despliega en el orden documentado.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
