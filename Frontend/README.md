# Frontend — Perfumes GOLD

Aplicación web construida con React, TypeScript, Vite y Tailwind CSS. La página de inicio consulta el catálogo público a través del gateway; las funciones de cuenta y compra se integrarán por etapas.

## Desarrollo local

```bash
npm ci
cp .env.example .env
npm run dev
```

La aplicación inicia por defecto en `http://localhost:5173`. El gateway debe estar activo en `http://localhost:3000`; durante el desarrollo, Vite reenvía las peticiones `/api` al gateway para evitar depender de CORS entre puertos.

En Docker Compose, `VITE_API_URL` se inyecta durante la compilación del frontend y apunta al gateway disponible para el navegador.

## Verificación

```bash
npm test
npm run lint
npm run build
```

Los contratos de la API están en [`../docs/api/`](../docs/api/). Para comprobar los flujos completos también se requiere una base de datos inicializada con los cambios pendientes descritos en [`../docs/data-contracts.md`](../docs/data-contracts.md).
