# Configuración del administrador único

Esta rama protege el panel de OroMielMakeUp con dos controles complementarios:

1. `ADMIN_USER_ID` compara la sesión autenticada con el UUID permitido en el servidor.
2. La migración `20261209000000_single_admin_policies.sql` limita las escrituras de Supabase a usuarios cuyo JWT contiene `app_metadata.store_role = "admin"`.

## Pasos obligatorios antes de probar el panel

1. En Supabase Auth, crea o conserva una única cuenta para el administrador.
2. Copia el UUID de esa cuenta (no la contraseña).
3. En Supabase, edita los **App Metadata** del usuario y establece:

```json
{
  "store_role": "admin"
}
```

No uses User Metadata para este rol: un usuario puede actualizar su propio User Metadata.
4. Configura `ADMIN_USER_ID` con exactamente el mismo UUID en el entorno local y en el proveedor de despliegue.
5. Configura `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` usando los valores del proyecto Supabase.
6. Aplica, en este orden y primero en un entorno de pruebas, las migraciones `20261209000000_single_admin_policies.sql`, `20261209001000_single_admin_storage_policies.sql` y `20261209002000_harden_metrics_rpc.sql`.
7. Cierra sesión y vuelve a iniciar sesión para obtener un JWT actualizado con el App Metadata nuevo.
8. Comprueba que la cuenta autorizada puede administrar el catálogo y que cualquier otra cuenta autenticada recibe acceso denegado.

## Variables

Usa `.env.example` como plantilla. Nunca añadas `.env.local`, claves service_role, contraseñas o tokens al repositorio.

## Limitaciones conocidas

- Esta fase no crea todavía las tablas de pedidos ni los flujos de inventario.
- La migración debe revisarse y probarse en un proyecto Supabase de staging antes de aplicarse en producción.
- El middleware no sustituye la autorización de servidor; las acciones administrativas llaman a `requireAdmin()`.
