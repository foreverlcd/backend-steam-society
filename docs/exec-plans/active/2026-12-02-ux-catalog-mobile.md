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
- [ ] Tocar un chip de área filtra sin botón; búsqueda de texto con debounce o envío.
- [ ] País es un select con opciones conocidas.
- [ ] Sin precio visible si los pagos están desactivados; con pagos, igual que hoy.
- [ ] Tarjeta legible en 390 px; contraste AA.
- [ ] Tests nuevos para filtros y precio oculto.
- [ ] `scripts/gate.sh` (web) en verde
- [ ] Docs: ninguno

## Fuera de alcance
- Fotos de perfil (Hito 3), cambios en la API.

## Bitácora
| Fecha | Quién | Qué pasó |
|---|---|---|
