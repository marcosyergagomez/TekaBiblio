# TekaBiblio

Producto full stack de **gestión bibliotecaria** (red de sedes): catálogo, préstamos, reservas, caja y panel staff, con roles y API propia.

**Demo en vivo:** [marcosyergagomez.com/tekabiblio](https://marcosyergagomez.com/tekabiblio)

Monorepo con API NestJS, web React y asistente local (FastAPI + Ollama).

## Qué incluye

- Catálogo multi-sede con búsqueda, estilos, puntuación y modos de vista
- Préstamos y reservas con alcance por rol
- Login demo por perfiles: Admin Global, Admin Sede, Bibliotecario, Socio Oro
- i18n ES/EN
- Asistente conversacional local (sin API de pago) sobre el catálogo y vencimientos
- Seguridad base: JWT bearer, validación DTO, Helmet, rate limit en auth
- Quality gate en CI (lint, types, tests, e2e, SAST, dependency review, CSP)

## Arquitectura

```text
TekaBiblio/
├─ apps/
│  ├─ api/        # NestJS + MySQL
│  ├─ assistant/  # FastAPI + Ollama
│  └─ web/        # React + Vite
├─ docker-compose.yml
├─ package.json
└─ pnpm-workspace.yaml
```

## Stack

- Backend: NestJS 11, TypeScript, mysql2
- Frontend: React 18, Vite 5, react-router-dom 7, i18next
- Base de datos: MySQL 8 (`apps/api/database`)
- Infra local: Docker Compose (db, api, web, assistant). phpMyAdmin en el profile `tools`
- Calidad: ESLint, TypeScript, Jest (API), Vitest (web)

La API usa MySQL como única fuente de datos en runtime. El doble en memoria solo existe para tests unitarios y para `DB_DISABLE=1`, que el arranque de producción rechaza.

## Requisitos

- Node.js >= 20 < 21
- Corepack habilitado (pnpm)
- Docker + Docker Compose (recomendado)

## Inicio rápido

1. Clonar e instalar:

```bash
git clone https://github.com/marcosyergagomez/TekaBiblio.git
cd TekaBiblio
corepack enable
pnpm install
```

2. Variables de entorno:

```bash
copy .env.example .env
copy apps\api\.env.example apps\api\.env
```

3. Base de datos:

```bash
docker compose up -d db
docker compose --profile tools up -d pma
```

4. API y web:

```bash
pnpm dev
```

Servicios por defecto:

- API: http://localhost:3000
- Health: http://localhost:3000/health
- Web: http://localhost:5173
- Asistente Python: http://localhost:8000 (si está levantado con Docker)
- Ollama: http://localhost:11434
- phpMyAdmin: http://localhost:8080 (solo con profile `tools`)
- Swagger: http://localhost:3000/api/v1 (si `ENABLE_SWAGGER=1` o `NODE_ENV!=production`)

## Asistente local

El chat usa Qwen2.5 3B vía Ollama (sin API de pago). Primera vez:

```bash
docker compose up -d ollama
docker compose --profile pull run --rm ollama-pull
docker compose up -d assistant api web
```

Sin Docker: `apps/assistant/README.md`.

## Variables de entorno clave

Archivo raíz (`.env`):

- `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE`
- `API_PORT`, `WEB_PORT`, `PMA_PORT`
- `JWT_SECRET`, `JWT_EXPIRES_IN`, `REFRESH_TOKEN_EXPIRES_DAYS`
- `DEMO_AUTH_PASSWORD`, `ALLOW_DEMO_PASSWORD_AUTH`
- `ALLOW_INSECURE_HEADER_AUTH`, `ALLOW_INSECURE_JWT_FOR_DEV`
- `ENABLE_SWAGGER`
- `AUTH_RATE_LIMIT_WINDOW_MS`, `AUTH_RATE_LIMIT_MAX`

Archivo API (`apps/api/.env`):

- `NODE_ENV`, `PORT`
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_POOL_SIZE`
- mismas variables de auth/hardening que en el archivo raíz

## Seguridad operativa

- Endpoints privados: `Authorization: Bearer <token>`
- Modo inseguro por cabeceras solo con `ALLOW_INSECURE_HEADER_AUTH=1` (producción lo rechaza)
- `GET /metrics` exige `METRICS_TOKEN`
- Login demo deshabilitado por defecto (`ALLOW_DEMO_PASSWORD_AUTH=1` para activarlo)
- `JWT_SECRET` mínimo 32 caracteres; sin defaults inseguros en runtime normal
- Swagger desactivable en producción con `ENABLE_SWAGGER=0`

## Scripts principales

```bash
pnpm dev
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm test:e2e:web
pnpm quality:gate
pnpm ci
```

API / web:

```bash
pnpm -C apps/api dev
pnpm -C apps/api test
pnpm -C apps/web dev
pnpm -C apps/web test
```

## Licencia

MIT. Ver `LICENSE`.
