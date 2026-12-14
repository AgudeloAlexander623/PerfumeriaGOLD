#!/bin/sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
ENV_FILE=${E2E_ENV_FILE:-"$ROOT_DIR/.env.e2e"}

if [ ! -f "$ENV_FILE" ]; then
  echo "No existe .env.e2e. Copia .env.e2e.example y agrega una llave JWT de pruebas." >&2
  exit 1
fi

# Exporta las opciones del proyecto aislado sin leer ni modificar el .env habitual.
set -a
. "$ENV_FILE"
set +a

case "${JWT_PRIVATE_KEY:-}" in
  ""|REEMPLAZAR_CON_PRIVATE_KEY_BASE64)
    echo "JWT_PRIVATE_KEY no está configurada en .env.e2e." >&2
    exit 1
    ;;
esac

# Fuerza un nombre no compartido para impedir tocar el volumen del entorno habitual.
COMPOSE_PROJECT_NAME="perfumesgold-e2e-$$"
TEST_POSTGRES_URL=${TEST_POSTGRES_URL:-"postgresql://${POSTGRES_USER:-perfumesgold}:${POSTGRES_PASSWORD:-perfumesgold_e2e_only}@127.0.0.1:${DB_PORT:-55432}/postgres"}
export COMPOSE_PROJECT_NAME TEST_POSTGRES_URL

# Mantiene todos los recursos en un nombre propio y los elimina al finalizar la suite.
compose() {
  docker compose \
    --project-name "$COMPOSE_PROJECT_NAME" \
    --env-file "$ENV_FILE" \
    -f "$ROOT_DIR/docker-compose.yml" \
    -f "$ROOT_DIR/docker-compose.test.yml" \
    "$@"
}

# Limpia solo el volumen y los contenedores del proyecto temporal creado aquí.
cleanup() {
  if [ "${STACK_STARTED:-0}" -eq 1 ]; then
    compose down --volumes --remove-orphans
  fi
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
STACK_STARTED=1
compose up --build --detach --wait --wait-timeout 240

(cd "$ROOT_DIR/Backend" && npm run test:integration)
(
  cd "$ROOT_DIR/Frontend"
  PLAYWRIGHT_BASE_URL="http://localhost:${FRONTEND_PORT:-5178}" \
  VITE_API_URL="${VITE_API_URL:-http://localhost:3100}" \
  npm run test:e2e
)
