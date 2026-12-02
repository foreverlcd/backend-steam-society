# UX: "Reportar o pedir ayuda" siempre visible

- **Repo:** web
- **Dificultad:** media (sonnet)
- **Rama:** feat/ux-report-everywhere

## Objetivo
Hoy solo se reporta desde reservas o el perfil de la mentora. Añadir un acceso "Ayuda" fijo en el header de la app (mismo lugar en todas las pantallas, WCAG 3.2.6) y un botón "Reportar" dentro de la videollamada que reporta a la otra persona de esa reserva, con un texto para menores: "Si algo te incomoda, puedes salir de la llamada y avisarnos".

## Contexto mínimo
- `src/components/layout/app-header.tsx`, `src/components/call/call-view.tsx`, `src/components/safety/report-dialog.tsx`, `src/lib/api/safety.ts`, `src/app/help/page.tsx`

## Archivos a tocar
- Los de arriba y sus tests (nuevos si no existen).

## Criterio de terminado
- [x] Enlace "Ayuda" visible en el header en escritorio y móvil.
- [x] En la llamada, "Reportar" abre el diálogo existente con la reserva y la otra persona; la llamada sigue o se puede salir.
- [x] Botones de la llamada de al menos 44 px.
- [x] Tests nuevos para header y botón en la llamada.
- [x] `scripts/gate.sh` (web) en verde
- [x] Docs: ninguno

## Fuera de alcance
- Cambios en el endpoint de reportes.

## Bitácora
| Fecha | Quién | Qué pasó |
|---|---|---|
| 2026-12-02 | sonnet (implementador) | Implementado; gate verde. El id de la otra persona se obtiene con `GET /bookings/:id` al pulsar Reportar (CallInfo no lo trae) |
| 2026-12-02 | codex (revisor) | Sin hallazgos |
