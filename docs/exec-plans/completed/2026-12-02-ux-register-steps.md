# UX: registro en dos pasos

- **Repo:** web
- **Dificultad:** media (sonnet)
- **Rama:** feat/ux-register-steps

## Objetivo
El registro es un formulario largo. Paso 1: rol y fecha de nacimiento (decide si se pide el correo del adulto). Paso 2: nombre, correo, contraseña (un solo campo con mostrar/ocultar, se puede pegar), correo del adulto si es menor de 14 con un texto cálido, y consentimientos. Volver atrás conserva los datos.

## Contexto mínimo
- `src/components/auth/register-form.tsx` y test, `src/lib/auth/age.ts`, `src/components/ui/*`

## Archivos a tocar
- Los de arriba (y un `PasswordField` en `src/components/ui/` si no existe).

## Criterio de terminado
- [x] Dos pasos con indicador "Paso 1 de 2"; foco al título del paso al avanzar.
- [x] Sin campo "Repite la contraseña"; botón Mostrar/Ocultar cuyo nombre accesible cambia con el estado.
- [x] La API recibe lo mismo que hoy (`guardianEmail` y `guardianConsent` solo si < 14).
- [x] Tests actualizados y nuevos para ambos pasos.
- [x] `scripts/gate.sh` (web) en verde
- [x] Docs: ninguno

## Fuera de alcance
- Cambios en la API.

## Bitácora
| Fecha | Quién | Qué pasó |
|---|---|---|
| 2026-12-02 | sonnet (implementador) | Implementado; gate verde |
| 2026-12-02 | codex (revisor) | BAJA: el botón seguía diciendo "Mostrar" con la contraseña visible → texto y nombre accesible alternan Mostrar/Ocultar (patrón GOV.UK); se quitó `aria-pressed` (criterio ajustado) |
