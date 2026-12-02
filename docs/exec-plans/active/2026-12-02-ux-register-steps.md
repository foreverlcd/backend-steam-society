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
- [ ] Dos pasos con indicador "Paso 1 de 2"; foco al título del paso al avanzar.
- [ ] Sin campo "Repite la contraseña"; botón mostrar/ocultar accesible (`aria-pressed`).
- [ ] La API recibe lo mismo que hoy (`guardianEmail` y `guardianConsent` solo si < 14).
- [ ] Tests actualizados y nuevos para ambos pasos.
- [ ] `scripts/gate.sh` (web) en verde
- [ ] Docs: ninguno

## Fuera de alcance
- Cambios en la API.

## Bitácora
| Fecha | Quién | Qué pasó |
|---|---|---|
