# Correo a la mentora cuando se revisa su perfil

- **Repo:** backend y web
- **Dificultad:** baja
- **Ramas:** feat/mentor-review-email (ambos)

## Objetivo
En las pruebas de uso, la mentora dijo que abandonaría mientras esperaba la aprobación porque nadie le avisaba. Pedido por el desarrollador.

## Decisiones
- Dos correos: `mentor.approved` (lleva a `/onboarding/schedule`) y `mentor.changes_requested` (incluye el motivo que escribió el admin).
- Se encolan en la misma transacción que la decisión (`EmailOutbox`, ADR-027): se guardan ambos o ninguno.
- Solo a cuentas `active`. Suspender y reactivar no envían correo.

## Criterio de terminado
- [x] Aprobar y rechazar encolan un solo correo; repetir la aprobación (409) no encola otro.
- [x] La web dice que se avisará por correo.
- [x] Probado en local de punta a punta con Mailpit.
- [x] e2e (115) y gates en verde.
