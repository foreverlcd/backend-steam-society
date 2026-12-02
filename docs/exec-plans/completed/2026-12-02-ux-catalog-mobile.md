# UX: catálogo pensado para el celular

- **Repo:** web
- **Dificultad:** media (sonnet)
- **Rama:** feat/ux-catalog-mobile

## Objetivo
Filtros por chips de área que se aplican al tocarlos (sin "Aplicar filtros"), país como select, precio oculto mientras los pagos estén desactivados (`GET /payments/config`) y tarjetas más simples: avatar de iniciales con color por área, rol en una línea, como máximo 2 áreas y CTA de ancho completo en móvil.

## Contexto mínimo
- `src/components/catalog/catalog-view.tsx` y test, `src/lib/catalog/format.ts`, `src/lib/api/{catalog,payments}.ts`, `src/app/globals.css` (tokens)

## Archivos a tocar
- Los de arriba; tokens nuevos `--color-area-*` en `globals.css` si hacen falta.

## Criterio de terminado
- [x] Tocar un chip de área filtra sin botón; búsqueda de texto con debounce o envío.
- [x] País es un select con opciones conocidas.
- [x] Sin precio visible si los pagos están desactivados; con pagos, igual que hoy.
- [x] Tarjeta legible en 390 px; contraste AA.
- [x] Tests nuevos para filtros y precio oculto.
- [x] `scripts/gate.sh` (web) en verde
- [x] Docs: ninguno

## Fuera de alcance
- Fotos de perfil (Hito 3), cambios en la API.

## Bitácora
| Fecha | Quién | Qué pasó |
|---|---|---|
| 2026-12-02 | sonnet (implementador) | Implementado; gate verde. Los chips de área salen de `GET /me/onboarding`, así que sin sesión no aparecen (igual que antes); país con la lista del onboarding |
| 2026-12-02 | codex (revisor) | Sin hallazgos |
