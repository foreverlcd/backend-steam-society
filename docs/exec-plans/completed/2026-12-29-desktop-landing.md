# UX: versión de escritorio y portada con las mentoras

- **Repo:** web
- **Dificultad:** media
- **Rama:** feat/desktop-layout (web)

## Objetivo
El desarrollador vio la app en su PC: todo le pareció muy pequeño y el menú poco entendible, y propuso tomar ideas de la interfaz de `somosmujeresdigitales`. Después pidió una portada propia y profesional, con las mentoras, banners e imágenes que se muevan y se acomoden al bajar (referencia: scroll-driven-animations.style).

## Decisiones
- **Menú lateral en pantallas de 1024 px o más**, con icono y nombre completo ("Buscar mentora", "Mis sesiones"), Ayuda, nombre de la persona y Cerrar sesión. En tablet y celular el menú no cambia.
- **Todo crece junto**: el tamaño base sube a 112,5 % desde 1024 px y a 125 % desde 1760 px, en vez de cambiar cada texto.
- Contenido hasta `max-w-6xl` y en dos columnas donde ayuda (inicio, horarios, perfil, sesiones). Fondo lavanda.
- **Una sola tarjeta de mentora** (`MentorCard`) en inicio y catálogo.
- De la referencia no se copiaron calificaciones, porcentajes, mensajes ni cifras: ahí son datos inventados.
- En el detalle de una mentora se elige primero una sesión gratuita, si tiene.
- **Portada**: retratos dispersos que se ordenan en fila, áreas que cruzan la pantalla, foto grupal que se abre y pasos que se apilan. Solo CSS (`animation-timeline`), sin dependencias. Sin soporte del navegador o con movimiento reducido, todo aparece ya ordenado.
- **Banner con tejido andino** (`Banner`, clase `textile`) en inicio, catálogo, registro y cierre de la portada.
- **Fotos** en `public/landing`, de `somosmujeresdigitales`. El desarrollador autorizó subirlas ("son parte de la plataforma y del proyecto"). Son decorativas: nunca llevan nombre, cita ni perfil.
- Letra de títulos: Bricolage Grotesque (licencia OFL, incluida), servida desde la app.

## Criterio de terminado
- [x] Revisado en 1280, 1440 y 1920 px, en celular y con movimiento reducido, sin desborde horizontal.
- [x] Gate web en verde.
- [x] Revisión.

## Fuera de alcance
- Sesiones de una a muchas personas y fotos en los perfiles.

## Bitácora
| Fecha | Quién | Qué pasó |
|---|---|---|
| 2026-12-29 | opus | Implementado. Las capturas a 1024 px mostraron los horarios aplastados; corregido. |
| 2026-12-29 | sonnet (revisor) | CAMBIOS, nueve observaciones (recomendaciones estrechas a 1024 px, portada cortada en apaisado, cifra de UNESCO sin "en el mundo", titular que presentaba los retratos como catálogo, aviso de cookies sobre el menú, teclado, encabezados, un test). Corregidas y comprobadas con capturas; no hubo segunda revisión. |
