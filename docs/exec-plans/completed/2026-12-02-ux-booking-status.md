# UX: estados de reserva en lenguaje claro con línea de tiempo

- **Repo:** web
- **Dificultad:** media (sonnet)
- **Rama:** feat/ux-booking-status

## Objetivo
Tras reservar, la mentee ve "Reserva creada. Estado: requested" (enum crudo) y no sabe que la mentora tiene 48 h para responder. Mostrar estados en español y una línea de tiempo (solicitud enviada → la mentora responde en 48 h → confirmada → sesión) al reservar y en la lista de reservas.

## Contexto mínimo
- `src/components/catalog/mentor-detail-view.tsx` (~línea 592), `src/components/dashboard/bookings-view.tsx` (`statusLabel`), `src/lib/api/types.ts` (Booking)
- Backend: `docs/04-STATE-MACHINES.md` (estados y vencimiento, R-06 48 h)

## Archivos a tocar
- Nuevo `src/lib/bookings/status.ts` (+ test) con etiquetas y pasos por estado; componente `src/components/bookings/booking-timeline.tsx` (+ test); los dos archivos de arriba y sus tests.

## Criterio de terminado
- [x] Ningún texto visible muestra un estado interno (`requested`, `confirmed`, ...).
- [x] La confirmación de reserva explica el plazo de respuesta (usa `expiresAt` si viene) y enlaza a "Mis reservas".
- [x] Línea de tiempo accesible (lista ordenada, paso actual con `aria-current="step"`), legible en 390 px.
- [x] Tests nuevos para: etiquetas por estado, timeline, confirmación.
- [x] `scripts/gate.sh` (web) en verde
- [x] Docs: ninguno

## Fuera de alcance
- Cambios en la API o en la máquina de estados.

## Bitácora
| Fecha | Quién | Qué pasó |
|---|---|---|
| 2026-12-02 | sonnet (implementador) | Implementado; gate verde |
| 2026-12-02 | codex (revisor) | MEDIA: `awaiting_payment` aparecía como "Reserva confirmada" → paso actual "Falta el pago para confirmar" con test |
