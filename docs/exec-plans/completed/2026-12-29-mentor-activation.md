# UX: activación de la mentora y anticipación mínima

- **Repo:** backend y web
- **Dificultad:** media
- **Ramas:** feat/mentor-min-notice (backend), feat/ux-mentor-activation (web)

## Objetivo
En la prueba del 2026-12-05 una mentora real no logró enviar su perfil. El paso "Completa tu perfil" enlazaba a `/dashboard/profile`, pero `POST /v1/me/profile/submit` exige el cuestionario (`/onboarding`). Además, ofertas y horarios aparecían disponibles antes de la aprobación, cuando la API los rechaza. La anticipación mínima no se podía editar.

## Criterio de terminado
- [x] `PUT /v1/me/profile` acepta `minNoticeHours` (1 a 168), solo para mentoras.
- [x] El checklist enlaza cada paso a donde se completa, marca el siguiente y permite enviar a revisión desde el inicio.
- [x] Ofertas y horarios se muestran bloqueados hasta la aprobación.
- [x] La mentora elige su anticipación en "Mi disponibilidad".
- [x] Con menos de 3 recomendaciones se invita a ver el catálogo.
- [x] `gate.sh full` (backend) y `gate.sh` (web) en verde.

## Fuera de alcance
- Editar `max_advance_days`; cambiar los defaults; reglas de aprobación.

## Bitácora
| Fecha | Quién | Qué pasó |
|---|---|---|
| 2026-12-29 | opus | Implementado; 115 e2e y gates en verde; revisado con capturas. |
| 2026-12-29 | sonnet (revisor) | MEDIA: Ofertas y Disponibilidad dejaban llenar el formulario sin aprobación → `ApprovalGate` en ambas páginas. Bajas: perfil suspendido, guardado con botón y test de recomendaciones, corregidas. |
