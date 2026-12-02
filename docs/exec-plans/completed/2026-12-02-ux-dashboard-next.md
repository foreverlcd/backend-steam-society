# UX: dashboard centrado en lo siguiente

- **Repo:** web
- **Dificultad:** media (sonnet)
- **Rama:** feat/ux-dashboard-next

## Objetivo
El dashboard repite datos de la cuenta y muestra "Lo que viene" con pasos ya hechos. Mentee: tarjeta "Tu próxima sesión" (fecha en su zona, mentora, cuenta regresiva y botón "Entrar a la llamada" cuando la llamada está disponible) o, si no hay, recomendaciones/catálogo. Mentora: checklist de activación (perfil completo → revisión → oferta activa → disponibilidad) con estado de aprobación y motivo de rechazo, y aviso de solicitudes por responder.

## Contexto mínimo
- `src/components/dashboard/dashboard-view.tsx` y su test; `src/lib/api/{bookings,profiles,scheduling}.ts`; `src/components/dashboard/bookings-view.tsx` (cómo se decide hoy cuándo se puede entrar a la llamada)
- Backend: `src/modules/bookings/application/calls.service.ts` (ventana para unirse)

## Archivos a tocar
- `dashboard-view.tsx` (+ subcomponentes nuevos en `src/components/dashboard/`), tests.

## Criterio de terminado
- [x] Se quitan "Tu cuenta" y "Lo que viene".
- [x] Mentee con reserva confirmada futura ve la próxima sesión; sin reservas ve recomendaciones o un CTA al catálogo.
- [x] Mentora ve un checklist que refleja su estado real y las solicitudes pendientes.
- [x] Estados de carga y error; sin llamadas nuevas a la API que no existan.
- [x] Tests nuevos para mentee con/sin sesión y mentora en varios estados.
- [x] `scripts/gate.sh` (web) en verde
- [x] Docs: ninguno

## Fuera de alcance
- Endpoints nuevos.

## Bitácora
| Fecha | Quién | Qué pasó |
|---|---|---|
| 2026-12-02 | sonnet (implementador) | Implementado; gate verde |
| 2026-12-02 | codex (revisor) | MEDIA: próxima sesión fuera de la primera página; MEDIA: "perfil completo" por heurística → `completion` del servidor; BAJA: conteo de solicitudes cortado en 20. Corregidos con paginación y tests |
| 2026-12-02 | Planificador (capturas) | Una mentora nueva veía "No encontramos el perfil de mentora": perfil y disponibilidad responden 404 sin perfil. Corregido en `fix/ux-mentor-checklist-new` tratando ese 404 como "nada hecho"; test agregado |
