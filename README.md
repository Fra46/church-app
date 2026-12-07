# ICC Vino Nuevo Jireh — Horarios y Recordatorios por WhatsApp

Aplicación web (Next.js) para la **Iglesia Cristiana Cuadrangular Vino Nuevo Jireh**. Permite armar el horario mensual de servicio (tipo tabla Word) y enviar recordatorios automáticos por WhatsApp a los servidores.

> “Por tanto, id, y haced discípulos a todas las naciones.” — Mateo 28:19  
> Horarios: **Miércoles 7:00 pm · Domingos 8:30 am** (configurables)

## Incluye
- **Login admin** (pastores) con sesión por cookie segura.
- **Servidores**: nombre + WhatsApp (+57), activar/desactivar.
- **Roles/puestos configurables** (escalable, sin tocar código).
- **Planificador mensual tipo tabla**: genera domingos/miércoles del mes y asigna servidores por rol.
- **Regla de negocio**: “Cena del Señor” solo aplica el **primer domingo del mes**.
- **Recordatorios WhatsApp**: generación de jobs con plantilla, envío dry-run o Meta Cloud API, log.
- **Cron**: `GET /api/cron/reminders` (Vercel Cron diario (Hobby)).
- **Frontend** con identidad visual de la iglesia (paleta cálida vino/dorado).

## Stack
- Next.js 14 (App Router) + TypeScript + Tailwind
- Prisma ORM
- **Local:** SQLite (`file:./dev.db`)
- **Producción (recomendado):** Postgres (Neon/Supabase) en Vercel

## Correr local
```bash
npm install
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```
Abrir http://localhost:3000

Login (seed): `pastora@iglesia.local` / `Cambiar123!` (cambiar en `.env`).

## Pruebas (incrementales)
```bash
npm run test   # reglas de negocio + generador de recordatorios
npm run build  # typecheck + build de producción
```

## Despliegue en Vercel (producción)
1. Crear DB Postgres (Neon/Supabase) y obtener `DATABASE_URL`.
2. En `prisma/schema.prisma` cambiar:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
3. Configurar variables en Vercel: `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `AUTH_SECRET`, `WHATSAPP_PROVIDER`, etc.
4. Build command: `npm run build` (incluye `prisma generate` por `postinstall`). Ejecutar `npx prisma db push` y `npm run db:seed` una vez contra la DB de prod.
5. Cron: `vercel.json` ya agenda `/api/cron/reminders` diario (8:00 AM Colombia, plan Hobby de Vercel). (Opcional) proteger con `CRON_SECRET`.

## WhatsApp (Meta Cloud API)
- Crear app en Meta for Developers y configurar WhatsApp Business Cloud API.
- Conectar el número **+57 318 2475146** (cuenta de empresa de la pastora). Revisar coexistencia/migración.
- Crear y aprobar **plantilla de utilidad** para recordatorios iniciados por el negocio.
- Variables:
  ```env
  WHATSAPP_PROVIDER=meta
  WHATSAPP_PHONE_NUMBER_ID=...
  WHATSAPP_ACCESS_TOKEN=...
  WHATSAPP_API_VERSION=v21.0
  ```
- Coste Colombia (utilidad): ~COP 2,9455 por mensaje. A ~60–100 mensajes/mes ≈ COP 180–300/mes.

## Estructura
- `prisma/schema.prisma` — modelo de datos
- `src/lib/auth.ts` — auth admin (HMAC cookie)
- `src/middleware.ts` — protección de rutas
- `src/lib/schedule/rules.ts` — reglas (Cena del Señor, zona horaria)
- `src/lib/reminders/*` — generación de recordatorios
- `src/lib/whatsapp/*` — adaptador WhatsApp (dry-run / Meta)
- `src/app/planner` — planificador mensual
- `src/app/reminders` — generación/envío/log
- `src/app/api/cron/reminders` — cron

## Próximos incrementos
- Confirmación por WhatsApp (webhook Sí/No) y re-asignación.
- Plantillas Meta parametrizadas por nombre.
- Exportar horario a PDF/imagen/enlace público.
- Copiar mes anterior / autoguardado por celda.
- Roles por usuario (varios admins).
