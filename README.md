# ICC Vino Nuevo Jireh — Sistema de Horarios y Recordatorios

Aplicación web para la **Iglesia Cristiana Cuadrangular Vino Nuevo Jireh** que permite organizar el horario mensual de servicio (servidores/roles), dar seguimiento a personas nuevas y gestionar mensajes por WhatsApp.

> “Por tanto, id, y haced discípulos a todas las naciones.” — Mateo 28:19

## Funcionalidades

- **Autenticación admin** con sesión segura (cookie HMAC) y control de acceso.
- **Servidores**: nombre, WhatsApp (+57), género, cónyuge enlazado (pareja), notas, activar/desactivar, búsqueda normalizada.
- **Personas nuevas**: módulo separado para registrar visitantes/personas nuevas, con enlace de pareja y seguimiento.
- **Roles/puestos configurables**: crear, editar, activar/desactivar, ordenar.
- **Planificador mensual** tipo matriz (servicios x roles):
  - Generación de servicios del mes.
  - Asignación por celda con guardado automático.
  - Detección de choques (misma persona en varios roles el mismo servicio).
  - Copiar mes anterior.
  - Asignación aleatoria de vacíos (respeta reglas; Cena del Señor por **pareja casada enlazada**).
  - Agregar/editar/eliminar servicios (incluye eventos especiales).
  - Exportar/imprimir y enlace público de solo lectura.
- **Reglas de negocio**:
  - “Cena del Señor” aplica solo el **primer domingo del mes** y se asigna por **pareja casada enlazada** (se muestra como una sola columna en el planificador).
  - “Ujieres”: 3 puestos (miércoles/domingo) y 4.º puesto solo domingo.
- **Recordatorios WhatsApp (servicio)**:
  - Reglas configurables (anticipación + plantilla con variables).
  - Generación de mensajes pendientes (jobs) sin duplicados.
  - Envío por adaptador `dry-run` (prueba) o Meta WhatsApp Cloud API.
  - Historial/estado de envíos.
  - Cron: `GET /api/cron/reminders`.
- **Mensajes por grupo**:
  - Envío manual por grupo (Personas nuevas, Mujeres, Hombres, Servidores, Todos).
  - Plantilla dinámica según el servicio/culto de referencia.
  - Historial de envíos.
- **Configuración**: tipos de servicio, reglas de recordatorio, usuarios admin, cambio de contraseña.
- **Seguridad**: protección de mutaciones en servidor, restricción de super admin para gestión sensible, rate limit en login, auditoría de eventos (`/audit`, solo super admin).
- **UI**: responsive, modo claro/oscuro, guía guiada, identidad visual de la iglesia.

## Stack

- **Next.js 14** (App Router) + **TypeScript** + **Tailwind CSS**
- **Prisma ORM** + **PostgreSQL** (Neon recomendado)
- **Auth**: sesión HMAC en cookie + bcrypt
- **WhatsApp**: adaptador `dry-run` / Meta Cloud API
- **Deploy**: Vercel

## Requisitos

- Node.js 18+ (recomendado 20+)
- Base de datos PostgreSQL (Neon)

## Configuración local

1. Instalar dependencias:
   ```bash
   npm install
   ```

2. Crear variables de entorno:
   ```bash
   cp .env.example .env
   ```
   Ajusta `DATABASE_URL`, `ADMIN_*`, `AUTH_SECRET`, etc.

3. Generar cliente Prisma y aplicar esquema:
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```

4. Iniciar en desarrollo:
   ```bash
   npm run dev
   ```
   Abrir http://localhost:3000

## Variables de entorno

Ver `.env.example`. Principales:

```env
# Base de datos
DATABASE_URL="postgresql://..."

# Admin inicial / bootstrap
ADMIN_EMAIL="..."
ADMIN_PASSWORD="..."
ADMIN_NAME="..."
AUTH_SECRET="cambia-este-secreto-en-produccion"

# WhatsApp
WHATSAPP_PROVIDER="dry-run" # dry-run | meta
WHATSAPP_PHONE_NUMBER_ID=""
WHATSAPP_ACCESS_TOKEN=""
WHATSAPP_API_VERSION="v21.0"
WHATSAPP_DEFAULT_COUNTRY_CODE="57"

# App
APP_TIMEZONE="America/Bogota"
APP_BASE_URL="http://localhost:3000"

# Cron (recomendado en producción)
CRON_SECRET="..."
```

## Scripts

```bash
npm run dev          # desarrollo
npm run build        # build de producción
npm run start        # ejecutar build
npm run lint         # lint
npm run test         # pruebas (vitest)
npm run db:generate  # prisma generate
npm run db:push      # aplicar schema a la BD
npm run db:seed      # seed inicial
```

## Despliegue en Vercel

1. Crear proyecto en Vercel y conectar el repositorio.
2. Configurar variables de entorno (las de `.env.example`).
3. Usar una base Postgres (Neon recomendado) en `DATABASE_URL`.
4. Build command: `npm run build` (incluye `prisma generate` en `postinstall`).
5. Aplicar schema/seed una vez contra la BD de producción:
   ```bash
   npx prisma db push
   npm run db:seed
   ```
6. Cron: `vercel.json` agenda `/api/cron/reminders` diariamente (plan Hobby). Configura `CRON_SECRET` y envíalo como `Authorization: Bearer <CRON_SECRET>`.

## WhatsApp (Meta Cloud API)

1. Crear/configurar app en Meta for Developers (WhatsApp Business Cloud API).
2. Conectar el número de la iglesia.
3. Configurar variables:
   ```env
   WHATSAPP_PROVIDER=meta
   WHATSAPP_PHONE_NUMBER_ID=...
   WHATSAPP_ACCESS_TOKEN=...
   ```
4. Probar primero en `dry-run` (no envía mensajes reales).

> Nota: los costos por mensaje/conversación dependen de la tarifa vigente de Meta/país y se pagan aparte.

## Seguridad (resumen)

- Sesiones firmadas (HMAC) + contraseñas con bcrypt.
- Middleware de protección de rutas.
- Validación/autorización en acciones de servidor y API de asignaciones.
- Restricción de acciones sensibles al super admin.
- Rate limit en login.
- Auditoría de eventos de acceso/cambios.
- Sin secretos en el repo (`.env` ignorado; usar `.env.example`).

## Estructura del proyecto

```text
prisma/
  schema.prisma        # Modelo de datos
  seed.ts              # Datos iniciales
src/
  app/                 # Rutas (App Router)
    planner/           # Planificador mensual
    members/           # Servidores
    roles/             # Roles
    reminders/         # Recordatorios
    settings/          # Configuración
    audit/             # Auditoría (super admin)
    api/               # Endpoints (assignments, cron)
  components/          # Componentes UI
  lib/
    auth.ts            # Auth/sesión/permisos/auditoría
    db/                # Prisma client
    schedule/          # Reglas de horario
    reminders/         # Generación de recordatorios
    whatsapp/          # Adaptador WhatsApp
```

## Notas

- El proyecto está pensado para uso interno de la iglesia.
- Los costos de infraestructura/WhatsApp (Vercel, Neon, Meta) dependen del uso y plan contratado.
- Recomendado: habilitar 2FA en GitHub/Vercel/Neon y definir `AUTH_SECRET`/`CRON_SECRET` fuertes en producción.
