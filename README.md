# Oromiel Makeup

Catálogo web con panel de administración para una tienda de maquillaje y cuidado de la piel
(El Carmen de Chucurí, Santander). Los pedidos se hacen por WhatsApp.

**Stack:** Next.js 16 · React 19 · Tailwind 4 · Supabase (Postgres, Auth, Storage) · Vercel

## Puesta en marcha

```bash
pnpm install
cp .env.example .env.local   # completa las llaves de Supabase
pnpm dev
```

## Base de datos

Ejecuta en orden los archivos de `supabase/migrations/` en el SQL Editor de Supabase.

Antes de publicar:

1. Ejecuta `20250104000000_admin_only_policies.sql` (solo los admins pueden escribir).
2. En Supabase > Authentication desactiva **Allow new users to sign up**.
3. Crea tu usuario admin en Authentication > Users y agrégalo a la tabla `admins`:

```sql
insert into public.admins (user_id)
  select id from auth.users where email = 'tu@correo.com';
```

## Despliegue

Vercel, con las variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
El gestor de paquetes es **pnpm** (`pnpm-lock.yaml`).

## Automatizaciones, auditoría y seguridad (Fases 8 y 9)

Después de las migraciones anteriores, ejecuta en Supabase SQL Editor:

`supabase/migrations/20261211000400_automation_audit_security.sql`

Incluye:
- Notificaciones internas al registrar pedidos y al cruzar el umbral de inventario.
- Recordatorios diarios de pedidos detenidos y clientes inactivos, generados al abrir el centro de notificaciones.
- Auditoría de cambios en precios, existencias, pedidos y perfiles CRM.
- Roles: propietario, gerente, pedidos/clientes, inventario, catálogo y solo lectura.
- Validaciones de permisos en endpoints, políticas RLS y operaciones sensibles de base de datos.

Para agregar un administrador: crea primero su usuario en Supabase Authentication > Users y luego, desde **Admin > Seguridad y permisos**, asígnale su UUID y rol. La migración asigna el rol de propietario a los administradores que ya existían para conservar el acceso actual.

Las alertas se muestran dentro del panel. No se envían correos ni SMS: para eso se necesitaría configurar un proveedor externo y sus credenciales.
