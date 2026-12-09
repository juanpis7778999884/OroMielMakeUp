# OroMielMakeUp — Arquitectura técnica y plan de evolución

## 1. Decisiones funcionales aprobadas

- Un único administrador; no habrá registro público de administradores.
- Los clientes podrán comprar sin crear una cuenta.
- El pedido se registra en la base de datos antes de abrir WhatsApp.
- WhatsApp se abrirá con un mensaje preparado; el cliente debe pulsar Enviar.
- No se integrará una pasarela de pago en esta etapa. El pago será contra entrega o por acuerdo directo.
- El costo de envío se acuerda manualmente y no se suma al subtotal automáticamente.
- El inventario se descuenta únicamente cuando el administrador confirma el pedido.
- El catálogo público mostrará únicamente productos publicados y disponibles.

## 2. Arquitectura lógica

### Presentación
- Next.js App Router y React.
- Rutas públicas: inicio, catálogo, categorías, detalle de producto, carrito y checkout.
- Rutas privadas: login y panel administrativo, incluyendo pedidos, productos, categorías e inventario.
- Componentes compartidos, accesibles y adaptables a móvil, tableta y escritorio.

### Aplicación / servidor
- Server Components para páginas públicas que puedan renderizarse en servidor.
- Server Actions o Route Handlers para mutaciones.
- Validación de entrada en servidor con esquemas Zod (dependencia a incorporar cuando se implemente).
- Módulos separados para pedidos, inventario, autorización administrativa y catálogo.
- Nunca confiar en precios, totales, stock, roles o estados enviados por el navegador.

### Datos
- Supabase PostgreSQL como fuente de verdad.
- Supabase Auth para la sesión del único administrador.
- Row Level Security habilitado en todas las tablas expuestas.
- Supabase Storage para imágenes.
- Operaciones críticas implementadas como funciones SQL transaccionales con permisos mínimos.

## 3. Modelo de datos propuesto para pedidos

### orders
- id UUID
- order_number único y legible
- customer_name
- customer_phone
- department
- city
- address
- delivery_notes nullable
- customer_notes nullable
- subtotal numeric(12,2)
- shipping_cost nullable (sin valor hasta acuerdo manual)
- total numeric(12,2) nullable mientras el envío no se acuerde, o subtotal si la política comercial lo define expresamente
- payment_method: cash_on_delivery | direct_agreement
- status: pending | confirmed | preparing | shipped | delivered | cancelled
- whatsapp_status: not_opened | link_generated (no afirmar que el mensaje fue enviado)
- created_at, updated_at

### order_items
- id UUID
- order_id UUID
- product_id UUID nullable para conservar el histórico si el producto se elimina
- product_name_snapshot
- unit_price_snapshot
- quantity
- line_total

### order_status_history
- id UUID
- order_id UUID
- previous_status nullable
- new_status
- changed_by UUID nullable
- note nullable
- created_at

Los nombres, precios y cantidades se copian al pedido al momento de la compra. El historial no debe depender de los datos actuales del catálogo.

## 4. Flujos de negocio

### Crear pedido (cliente anónimo)
1. El cliente envía datos de contacto, dirección, método de pago y lista de product_id/cantidad.
2. El servidor valida formato, límites y campos obligatorios.
3. Una operación SQL transaccional vuelve a leer productos y precios desde PostgreSQL, verifica que estén publicados y disponibles, calcula subtotales y crea orders + order_items.
4. El stock NO se descuenta en este paso.
5. El servidor devuelve el identificador y un resumen derivado de la base de datos.
6. El navegador construye el enlace wa.me con el número empresarial configurado y el texto URL-encoded.
7. La interfaz informa que el pedido quedó registrado y que el mensaje debe enviarse manualmente en WhatsApp.

El endpoint debe limitar tamaño de carrito, cantidades máximas, frecuencia de solicitudes y longitud de campos. Añadir idempotency_key para evitar pedidos duplicados por doble clic o reintentos.

### Confirmar pedido (administrador)
1. Verificar sesión y que el usuario sea el UUID administrativo autorizado.
2. Ejecutar una función SQL transaccional.
3. Bloquear las filas de productos afectadas (SELECT ... FOR UPDATE).
4. Comprobar nuevamente el stock de todos los productos.
5. Si falta inventario, cancelar toda la operación y devolver un error controlado.
6. Descontar cantidades de forma atómica y actualizar el estado del pedido a confirmed.
7. Insertar el cambio en order_status_history dentro de la misma transacción.

La confirmación debe ser idempotente: no descontar dos veces si el pedido ya está confirmado. Si un pedido confirmado se cancela, definir una operación administrativa separada para reponer stock una sola vez y dejar auditoría.

### WhatsApp
- Formato internacional E.164 sin + ni espacios en wa.me.
- Codificar el texto completo con encodeURIComponent.
- El mensaje contiene order_number, artículos, cantidades, subtotal, datos de entrega y aviso de envío por acordar.
- Abrir en una nueva pestaña/ventana desde una interacción explícita del usuario.
- No marcar el pedido como confirmado ni el mensaje como enviado por el mero hecho de abrir el enlace.

## 5. Seguridad: controles obligatorios

- El middleware solo mejora navegación; no es la frontera de autorización.
- Cada Server Action/Route Handler administrativo debe comprobar la sesión y el UUID permitido.
- Sin signup público. Crear el usuario administrador de forma controlada desde Supabase Auth y guardar su UUID en configuración privada.
- El rol administrativo no debe derivarse de un campo editable por el propio usuario.
- RLS para impedir lectura pública de pedidos y datos personales.
- No conceder a anon/authenticated políticas amplias de escritura sobre productos, categorías, configuración o inventario.
- La creación de pedidos anónimos debe pasar por una función RPC estrecha que valide y calcule datos; no conceder acceso general a las tablas orders/order_items.
- La función RPC debe fijar search_path, cualificar objetos, revocar ejecución de PUBLIC cuando proceda y conceder únicamente al rol necesario.
- Nunca exponer SUPABASE_SERVICE_ROLE_KEY ni secretos en NEXT_PUBLIC_*.
- Rate limiting, validación estricta, límites de payload y protección contra automatización.
- Registrar eventos administrativos y cambios de estado sin guardar secretos.
- Política de retención y acceso mínimo para datos personales de clientes.

## 6. Auditoría inicial del repositorio (rama main)

- El proyecto ya usa Next.js 16, React 19, TypeScript, Supabase SSR y Tailwind CSS 4.
- Ya existen páginas públicas de inicio, catálogo, producto y promociones, además de componentes de marca y fotografías en public/.
- Ya existe login y un panel administrativo para catálogo, categorías, promociones y configuración.
- El middleware actual comprueba si existe un usuario autenticado para /admin, pero no comprueba que sea el único administrador autorizado.
- La migración inicial contiene políticas de escritura para cualquier usuario authenticated en varias tablas. Deben reemplazarse por autorización exclusiva del administrador.
- Las Server Actions de productos/categorías/promociones/configuración requieren comprobación de rol explícita en servidor.
- next.config.mjs tiene typescript.ignoreBuildErrors = true; debe retirarse después de corregir los errores que revele.
- Existen package-lock.json y pnpm-lock.yaml; seleccionar un único gestor y conservar un solo lockfile.
- La función increment_product_metric usa SECURITY DEFINER y requiere revisión de search_path, privilegios y validación.
- No se encontraron tablas ni flujos de pedidos en la migración inicial.
- La capa lib/data.ts convierte errores de consulta en listas vacías; añadir observabilidad y estados de error para no ocultar fallos.
- No se ha ejecutado build, lint ni pruebas en este análisis remoto. Los resultados de CI deben verificarse desde un entorno de ejecución.

## 7. Fases de implementación

### Fase 1 — Preparación y seguridad base
- Documentar arquitectura (este documento).
- Crear rama de trabajo separada.
- Inventariar y corregir controles de acceso.
- Confirmar el UUID del único administrador en configuración privada.
- Diseñar y probar migraciones de pedidos antes de aplicarlas al proyecto Supabase de producción.
- Retirar la supresión de errores TypeScript y resolver incidencias.
- Elegir npm o pnpm y estandarizar instalación.

### Fase 2 — Tienda y experiencia visual
- Rediseñar inicio y navegación conservando paleta y recursos propios.
- Catálogo por categorías, búsqueda, filtros, fichas y estados sin stock.
- Componentes responsive y accesibles.
- Optimización de imágenes y métricas de rendimiento.

### Fase 3 — Carrito y pedidos
- Carrito persistente sin cuenta.
- Checkout.
- RPC de creación de pedidos con cálculo server-side.
- Enlace de WhatsApp preparado.
- Pantalla de resultado y prevención de duplicados.

### Fase 4 — Administración de pedidos e inventario
- Bandeja de pedidos y detalle.
- Confirmación transaccional con bloqueo de stock.
- Historial de estados.
- Cancelación y reposición de inventario controlada.

### Fase 5 — Pruebas y salida
- Pruebas RLS anon/authenticated/admin.
- Pruebas de concurrencia de inventario e idempotencia.
- Pruebas de formularios, pedidos y enlaces WhatsApp.
- Pruebas responsive, accesibilidad, SEO, Lighthouse y Core Web Vitals.
- Despliegue gradual y revisión de logs.

## 8. Pendientes que requieren datos del negocio

- Número oficial de WhatsApp en formato internacional.
- UUID del único usuario administrador de Supabase Auth (no compartir contraseña ni claves).
- Definición comercial de cómo mostrar el total cuando el envío aún no está acordado: subtotal de productos + leyenda “envío por acordar”, o total final únicamente después de acordarlo.
- Política de cancelación de pedidos confirmados y reposición de inventario.
