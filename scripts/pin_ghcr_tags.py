#!/usr/bin/env python3
"""Fija en render.yaml los tags inmutables `sha-<commit>` de las imágenes GHCR.

Uso:
    scripts/pin_ghcr_tags.py               # usa origin/main (o HEAD si no existe)
    scripts/pin_ghcr_tags.py <ref>         # p. ej. 07aaea0, HEAD, origin/main
    scripts/pin_ghcr_tags.py --check [ref] # solo verifica que render.yaml esté al día

Tras cada push a main, `.github/workflows/release-ghcr.yml` publica las imágenes
backend con los tags `main`, `latest` y `sha-<7 caracteres del commit>`. Ejecuta
este script, commitea `render.yaml` y Render usará la imagen inmutable.
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RENDER_YAML = ROOT / "render.yaml"
SERVICES = ("security", "catalog", "orders", "gateway")
IMAGE_URL = re.compile(
    r"(url: ghcr\.io/agudeloalexander623/perfumes-"
    r"(?P<service>security|catalog|orders|gateway):)(?P<tag>\S+)"
)


def fail(message: str) -> "NoReturn":
    print(f"ERROR: {message}", file=sys.stderr)
    raise SystemExit(1)


def resolve_short_sha(ref: str | None) -> str:
    if ref is None:
        candidates = ("origin/main", "HEAD")
        ref = next(
            (
                candidate
                for candidate in candidates
                if subprocess.run(
                    ["git", "-C", str(ROOT), "rev-parse", "--verify", "--quiet", f"{candidate}^{{commit}}"],
                    capture_output=True,
                ).returncode
                == 0
            ),
            None,
        )
        if ref is None:
            fail("No se encontró origin/main ni HEAD en este repositorio.")
    result = subprocess.run(
        ["git", "-C", str(ROOT), "rev-parse", "--verify", f"{ref}^{{commit}}"],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        fail(f"Referencia git inválida: {ref}")
    return result.stdout.strip()[:7]


def apply_tag(content: str, short_sha: str) -> str:
    seen: list[str] = []

    def replace(match: re.Match[str]) -> str:
        seen.append(match.group("service"))
        return f"{match.group(1)}sha-{short_sha}"

    updated = IMAGE_URL.sub(replace, content)
    missing = sorted(set(SERVICES) - set(seen))
    if missing or len(seen) != len(SERVICES):
        fail(
            "render.yaml no contiene exactamente una URL GHCR por servicio. "
            f"Servicios encontrados: {sorted(seen)}; faltan: {missing}"
        )
    return updated


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ref", nargs="?", help="commit o rama de referencia (default: origin/main)")
    parser.add_argument("--check", action="store_true", help="no escribe; falla si render.yaml no está al día")
    args = parser.parse_args()

    short_sha = resolve_short_sha(args.ref)
    original = RENDER_YAML.read_text(encoding="utf-8")
    updated = apply_tag(original, short_sha)
    target = f"sha-{short_sha}"

    if args.check:
        if original != updated:
            fail(f"render.yaml no está fijado a {target} (ejecuta scripts/pin_ghcr_tags.py)")
        print(f"OK: render.yaml usa imágenes inmutables {target}")
        return

    if original == updated:
        print(f"render.yaml ya estaba fijado a {target}; sin cambios.")
        return

    RENDER_YAML.write_text(updated, encoding="utf-8")
    print(f"render.yaml actualizado a {target} para: {', '.join(SERVICES)}")


if __name__ == "__main__":
    main()
