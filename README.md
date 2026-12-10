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

## Importar fotos en masa

En el panel: **Productos > Importar fotos**. Una foto = un producto en borrador (oculto en la tienda).
Luego **Productos > Borradores** para poner el precio y publicar.

- Ejecuta `supabase/migrations/20250105000000_product_drafts.sql` (agrega la columna `is_draft`).
- Para que la IA ponga nombre, descripción y categoría, agrega en Vercel UNA de estas variables
  y vuelve a desplegar:
  - `GEMINI_API_KEY` (Google AI Studio; tiene nivel gratis). Opcional: `GEMINI_MODEL`.
  - `ANTHROPIC_API_KEY` (de pago). Opcional: `ANTHROPIC_MODEL`.
  Si hay las dos, se usa Anthropic. Sin ninguna, el nombre sale del nombre del archivo.
