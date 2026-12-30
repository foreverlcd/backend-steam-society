# Reuniones en grupo y videollamadas por LiveKit

- **Repo:** backend y web
- **Dificultad:** alta
- **Rama:** feat/livekit-group-sessions (backend), feat/livekit-rooms (web)

## Objetivo
El desarrollador pidió reuniones de una mentora con muchas mentees, "como un meet normal", y que las llamadas 1 a 1 usen el mismo servicio. Aprobó LiveKit Cloud (plan gratuito) para tenerlo desplegado cuanto antes. Ver ADR-030.

## Decisiones
- **La mentora programa** título, descripción, fecha, duración (15 a 180 min) y lugares (2 a 50). Solo gratuitas. Se guarda como `offering` de tipo `group` más una `session`; sin migración.
- **La mentee se une con un toque**: la reserva nace `confirmed`. Mismas reglas que una reserva 1:1 (perfil, correo confirmado, bloqueos, cruces). Los lugares se cuentan con el lock de la mentora tomado.
- **Entrada**: la mentora por `/call/group/<sessionId>`; la mentee por su reserva, `/call/<bookingId>`. Mismo horario que 1:1 (15 min antes, 30 después).
- **En la sala**: la mentora silencia a todas, saca personas (no pueden volver) y es la única que comparte pantalla. Las mentees entran con cámara y micrófono apagados y las demás ven solo su nombre y la inicial del apellido.
- **Pase de entrada de 2 min** y uno nuevo cada vez que se entra. LiveKit autoalojado no anula un pase ya emitido (comprobado con la versión 1.14.1), así que cada minuto se vuelve a sacar a quien ya no tiene lugar mientras la sala esté abierta.
- **Identidad opaca**: en un grupo, a cada mentee la identifica su reserva y no su usuario. Para reportar a otra participante se envía `groupSeatId`.
- **Sin SDK en el backend**: JWT HS256 con `node:crypto` y la API HTTP de LiveKit. En la web, `livekit-client`, que se descarga solo al entrar a la sala.
- **Sin las tres variables `LIVEKIT_*`**: las llamadas 1:1 van de navegador a navegador (ADR-028) y las reuniones en grupo no se ofrecen.
- Un barrido cada 5 min cierra las salas cuyo horario terminó, para no gastar minutos del plan.

## Criterio de terminado
- [x] Reunión real con tres navegadores contra un LiveKit local: video, audio, chat, silenciar, sacar, reingreso rechazado y cierre.
- [x] Llamada 1:1 real por la misma vía.
- [ ] Prueba con el proyecto de LiveKit Cloud y dos redes distintas (necesita las claves del desarrollador).

## Fuera de alcance
- Grabación, reuniones de pago, lista de espera y levantar la mano.
- Bloqueos entre dos mentees de una misma reunión: el bloqueo solo actúa entre mentee y mentora.
- Las participantes pueden estar en la sala sin la mentora (15 min antes o si se le corta la conexión). Falta decidirlo junto con DA-01 (menores).

## Bitácora
| Fecha | Quién | Qué pasó |
|---|---|---|
| 2026-12-29 | opus | Implementado y probado con navegadores reales. |
| 2026-12-29 | sonnet (revisor) | CAMBIOS en ambos repos. Corregido: la sala mostraba el id de usuario (servía para averiguar el nombre completo de otra mentee), se podía entrar al grupo de una mentora ya no aprobada, pases que seguían sirviendo, sala abierta al suspender a la mentora, textos que prometían correos o bloqueos inexistentes, errores de entrada y tests. No hubo segunda revisión. Sin cambio: subir `LEGAL_VERSION` (queda con DA-04) y paginar las reservas para marcar grupos ya tomados (basta con las 50 más recientes en el piloto). |
