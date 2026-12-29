# UX: activación de la mentora y anticipación mínima

- **Repo:** backend y web
- **Dificultad:** media
- **Ramas:** feat/mentor-min-notice (backend), feat/ux-mentor-activation (web)

## Objetivo
En la prueba del 2026-12-05 una mentora real no logró enviar su perfil. El paso "Completa tu perfil" enlazaba a `/dashboard/profile`, pero `POST /v1/me/profile/submit` exige el cuestionario (`/onboarding`). Además, ofertas y horarios aparecían disponibles antes de la aprobación, cuando la API los rechaza. La anticipación mínima no se podía editar.

## Criterio de terminado
- [ ] `PUT /v1/me/profile` acepta `minNoticeHours` (1 a 168), solo para mentoras.
- [ ] El checklist enlaza cada paso a donde se completa, marca el siguiente y permite enviar a revisión desde el inicio.
- [ ] Ofertas y horarios se muestran bloqueados hasta la aprobación.
- [ ] La mentora elige su anticipación en "Mi disponibilidad".
- [ ] Con menos de 3 recomendaciones se invita a ver el catálogo.
- [ ] `gate.sh full` (backend) y `gate.sh` (web) en verde.

## Fuera de alcance
- Editar `max_advance_days`; cambiar los defaults; reglas de aprobación.
