# TuMarca — Pasarela de Pagos Independiente (`work/`)

Aplicación Next.js 15 **100 % independiente** del portal principal (`Aval`), respaldada por **Neon PostgreSQL** con Panel Administrador integrado.

## Cómo ejecutar

```bash
cd work
pnpm install
pnpm run db:init   # Aplica db/schema.sql y crea el usuario admin inicial (idempotente)
pnpm dev           # Levanta en http://localhost:3001
```

## Rutas principales

- `/` — Lanzador Sandbox para probar sesiones de Bre-B, Tarjetas y PSE.
- `/checkout/[sessionId]` — Checkout exclusivo del método elegido desde el portal comercio.
- `/admin/login` y `/admin` — Panel Administrador protegido con sesión `HttpOnly` en PostgreSQL (`admin_sessions`).

## Tablas en Neon PostgreSQL (`db/schema.sql`)

- `admin_users` — Usuarios administradores (contraseña con `scrypt` + salt).
- `admin_sessions` — Sesiones activas del panel (token hasheado con SHA-256).
- `payment_methods_config` — Configuración viva de `breb`, `tarjetas` y `pse` (activo, montos min/max, comisiones, llave Bre-B).
- `checkout_sessions` — Sesiones de pago y resultados de transacciones (CUS, autorización, estado).
- `transaction_events` — Auditoría inmutable de cada cambio de estado o acción administrativa.
- `webhook_deliveries` — Historial de envíos HMAC-SHA256 al comercio (`Aval`) con soporte de reintento.
- `gateway_settings` — Ajustes globales (`session_ttl_minutes`, `maintenance_mode`).
