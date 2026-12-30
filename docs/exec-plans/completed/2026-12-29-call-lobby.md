# UX: antes y después de la videollamada

- **Repo:** web
- **Dificultad:** media
- **Rama:** feat/ux-call-lobby

## Objetivo
Que cada persona compruebe micrófono y red antes de entrar, conozca las normas, y al salir tenga un siguiente paso.

## Criterio de terminado
- [x] Sala de espera: medidor de micrófono, prueba de red (candidatos ICE) y "Entrar solo con audio".
- [x] Normas visibles antes de entrar.
- [x] Al salir: volver a entrar, reservar otra sesión (mentee) y reportar.
- [x] Ideas de mensaje al reservar, sin borrar lo ya escrito.
- [x] `gate.sh` (web) en verde y prueba en navegador.

## Fuera de alcance
- Valoraciones (requieren backend), elegir dispositivo, ahorro de datos del video recibido.

## Bitácora
| Fecha | Quién | Qué pasó |
|---|---|---|
| 2026-12-29 | opus | Implementado; probado en navegador con cámara y micrófono simulados, una sola persona en la sala. |
| 2026-12-29 | opus | La prueba pulsó "Salir" del menú en vez del de la llamada: el botón ahora dice "Colgar". |
| 2026-12-29 | sonnet (revisor) | Faltaba el test de "Entrar solo con audio"; teclado en el medidor, ideas que no caben y "Volver a comprobar". Corregidos. |
