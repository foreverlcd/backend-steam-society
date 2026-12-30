# 03 · Modelo de datos (PostgreSQL 18 + Prisma 7)

El esquema completo es el MAPA. Las migraciones llegan por etapa (sección "Migraciones por etapa"); no se crean tablas de hitos futuros.

## Principios
- Tablas y columnas en `snake_case`; en Prisma, modelos `PascalCase` con `@@map("snake_case")` y campos `camelCase` con `@map("snake_case")`. Tablas en singular.
- IDs `uuid` v7 generados por la base con `uuidv7()` (`@default(dbgenerated("uuidv7()"))`), ordenados por tiempo (P-08 aceptada; función nativa de PostgreSQL 18).
- Fechas: `timestamptz` en UTC (`@db.Timestamptz(3)`); `created_at`/`updated_at` en tablas mutables. Reglas recurrentes: hora local (`time`) + zona IANA (`text`).
- Dinero: entero en unidad mínima (`amount_minor`) + `currency` (ISO 4217, `char(3)`). Nunca float ni decimal.
- Estados como enums de PostgreSQL. Taxonomías (áreas, idiomas) como tablas editables.
- Correo normalizado a minúsculas en la aplicación; índice único sobre `email`.
- Borrado: `deleted_at` en `user` (anonimización a petición; ver DA-04). Registros financieros y `audit_log` son inmutables.
- Restricciones que Prisma no expresa (exclusión, CHECK, columnas generadas) se escriben a mano con `prisma migrate dev --create-only` y se editan en el SQL [verificado en documentación de Prisma].

## Diagrama ER: Hito 1
```mermaid
erDiagram
  USER {
    uuid id PK
    string email UK
    string password_hash
    enum role
    enum status
    date birth_date
    string timezone
    timestamptz email_verified_at
    timestamptz created_at
    timestamptz deleted_at
  }
  AUTH_SESSION {
    string sid PK
    json sess
    timestamp expire
  }
  PASSWORD_RESET_TOKEN {
    uuid id PK
    uuid user_id FK
    string token_hash UK
    timestamptz expires_at
    timestamptz used_at
  }
  EMAIL_VERIFICATION_TOKEN {
    uuid id PK
    uuid user_id FK
    string token_hash UK
    timestamptz expires_at
    timestamptz used_at
  }
  USER_TOTP {
    uuid user_id PK
    string secret_ciphertext
    timestamptz confirmed_at
    bigint last_used_time_step
  }
  MFA_RECOVERY_CODE {
    uuid id PK
    uuid user_id FK
    string code_hash
    timestamptz used_at
  }
  MENTOR_PROFILE {
    uuid user_id PK
    string headline
    string bio
    int years_experience
    string country
    enum status
    uuid reviewed_by
    int min_notice_hours
    int max_advance_days
  }
  MENTEE_PROFILE {
    uuid user_id PK
    string goals
    enum education_level
    enum career_stage
    string country
  }
  AREA {
    uuid id PK
    string name UK
    uuid parent_id FK
    boolean active
  }
  OFFERING {
    uuid id PK
    uuid mentor_id FK
    string title
    enum type
    int duration_minutes
    int capacity
    boolean is_free
    int price_minor
    string currency
    boolean active
  }
  SESSION {
    uuid id PK
    uuid offering_id FK
    uuid mentor_id FK
    timestamptz starts_at
    timestamptz ends_at
    int capacity
    enum status
    string meeting_url
  }
  BOOKING {
    uuid id PK
    uuid session_id FK
    uuid mentee_id FK
    enum status
    timestamptz expires_at
    boolean payment_required
    int price_minor
    string currency
    enum cancelled_by
    enum no_show_party
  }
  AVAILABILITY_RULE {
    uuid id PK
    uuid user_id FK
    int weekday
    time start_time
    time end_time
    string timezone
  }
  USER ||--o| MENTOR_PROFILE : "rol mentor"
  USER ||--o| MENTEE_PROFILE : "rol mentee"
  USER ||--o{ PASSWORD_RESET_TOKEN : "solicita"
  USER ||--o{ EMAIL_VERIFICATION_TOKEN : confirma
  USER ||--o| USER_TOTP : "2FA"
  USER ||--o{ MFA_RECOVERY_CODE : "respaldo"
  USER ||--o{ AVAILABILITY_RULE : define
  USER ||--o{ ONBOARDING_RESPONSE : responde
  USER ||--o{ AUDIT_LOG : "actor"
  AREA ||--o{ AREA : subareas
  AREA ||--o{ MENTOR_AREA : clasifica
  MENTOR_PROFILE ||--o{ MENTOR_AREA : cubre
  AREA ||--o{ MENTEE_INTEREST : interesa
  MENTEE_PROFILE ||--o{ MENTEE_INTEREST : declara
  LANGUAGE ||--o{ MENTOR_LANGUAGE : habla
  MENTOR_PROFILE ||--o{ MENTOR_LANGUAGE : habla
  LANGUAGE ||--o{ MENTEE_LANGUAGE : habla
  MENTEE_PROFILE ||--o{ MENTEE_LANGUAGE : habla
  MENTOR_PROFILE ||--o{ OFFERING : publica
  OFFERING ||--o{ SESSION : genera
  MENTOR_PROFILE ||--o{ SESSION : "dueña del horario"
  SESSION ||--o{ BOOKING : asientos
  MENTEE_PROFILE ||--o{ BOOKING : reserva
```

## Diagrama ER: hitos 2 y 3 (solo relaciones; NO crear todavía)
```mermaid
erDiagram
  BOOKING ||--o| PAYMENT : "si es de pago"
  PAYMENT ||--o{ REFUND : tiene
  PAYMENT ||--o{ LEDGER_TRANSACTION : registra
  MENTOR_PROFILE ||--o{ PAYOUT : recibe
  LEDGER_TRANSACTION ||--|{ LEDGER_LINE : "suma cero"
  LEDGER_ACCOUNT ||--o{ LEDGER_LINE : recibe
  BOOKING ||--o{ REVIEW : origina
  USER ||--o{ REPORT : reporta
  USER ||--o{ BLOCK : bloquea
  CONVERSATION ||--o{ CONVERSATION_MEMBER : tiene
  CONVERSATION ||--o{ MESSAGE : contiene
  USER ||--o{ FILE_ASSET : sube
```

## Diccionario de tablas: Hito 1
Enums: `user_role(mentee, mentor, admin)` · `user_status(pending_verification, active, suspended, deleted)` · `mentor_status(draft, pending_review, approved, rejected, suspended)` · `education_level(school, undergraduate, graduate, career_change, other)` · `career_stage(school, preuniversity, university, early_career)` · `offering_type(one_to_one, group)` · `session_status(open, cancelled, completed)` · `booking_status(requested, awaiting_payment, confirmed, declined, cancelled, expired, completed, no_show)` · `cancel_actor(mentee, mentor, admin, system)` · `no_show_party(mentee, mentor)`.

**identity**
- `user`: `id`, `email` (UK, minúsculas; CHECK `email = lower(email)`), `password_hash` (null si la autenticación es externa), `role`, `status`, `first_name`, `last_name`, `birth_date` (date; obligatoria en el registro, nula solo para admins de seed; DA-01; CHECK `user_birth_date_required_check`), `timezone` (IANA, default `America/Lima`), `locale` (default `es`), `email_verified_at` (fuente de verdad de la verificación de correo; ADR-024), `terms_accepted_at` (`timestamptz(3)`, nulo; momento en que aceptó términos y aviso de privacidad en el registro), `terms_version` (text, nulo; `LEGAL_TERMS_VERSION` aceptada), `guardian_consent_at` (`timestamptz(3)`, nulo; consentimiento de madre, padre o tutor, obligatorio en el registro si es menor de 14 años; Ley 29733 y su reglamento de 2024), `created_at`, `updated_at`, `deleted_at`. Las tres columnas de consentimiento son nulas para filas previas y admins de seed (migración `20261118152922_add_user_legal_consent`); se exportan con los datos personales y se conservan al anonimizar como prueba del consentimiento (provisional, DA-04).
- `auth_session`: `sid` (varchar PK), `sess` (json), `expire` (timestamp(6)); la usa `connect-pg-simple` para las sesiones de autenticación. Se llama `auth_session`, no `session`, porque `session` queda reservado para las sesiones de mentoría de la etapa 1.5. No tiene FK: el `userId` vive dentro del JSON de `sess`; la revocación masiva se hace con SQL sobre `sess->>'userId'`.
- `password_reset_token`: `id` (uuid v7), `user_id` (FK a `user`, `ON DELETE CASCADE`), `token_hash` (UK; SHA-256 hexadecimal del token, nunca el token en claro), `expires_at` (`timestamptz(3)`, 1 hora), `used_at` (`timestamptz(3)`, un solo uso), `created_at`. El token se consume de forma atómica (`UPDATE ... WHERE used_at IS NULL`).
- `email_verification_token` (ADR-024): `id` (uuid v7), `user_id` (FK a `user`, `ON DELETE CASCADE`, índice), `token_hash` (UK; SHA-256 del token, nunca el token en claro), `new_email` (null = verificar el correo actual; con valor = cambio de correo pendiente; CHECK: en minúsculas y sin espacios), `expires_at` (`timestamptz(3)`, `EMAIL_VERIFICATION_TTL_HOURS`, 48 por defecto), `used_at`, `created_at`. CHECK `expires_at > created_at`. Emitir un token nuevo borra los no usados del mismo tipo (verificar o cambiar); consumirlo es atómico y marca `user.email_verified_at`.
- `user_totp` (ADR-024): `user_id` (PK y FK a `user`, `ON DELETE CASCADE`; un factor por usuaria), `secret_ciphertext` (AES-256-GCM con formato `v1.<iv>.<tag>.<texto>`; nunca el secreto en claro), `confirmed_at` (null hasta que la usuaria prueba un primer código; el 2FA está activo solo con `confirmed_at` no nulo), `last_used_time_step` (`bigint`; el mayor paso de 30 s aceptado, para rechazar repeticiones), `created_at`, `updated_at`. CHECK `last_used_time_step IS NULL OR >= 0` y CHECK `secret_ciphertext LIKE 'v1.%'`.
- `mfa_recovery_code` (ADR-024): `id` (uuid v7), `user_id` (FK a `user`, `ON DELETE CASCADE`), `code_hash` (SHA-256 del código normalizado), `used_at` (un solo uso), `created_at`. UK `(user_id, code_hash)`. Se generan 10 por activación o regeneración; regenerar reemplaza los anteriores.
- Backfill en la migración `20261117150930_add_email_verification_and_mfa`: `UPDATE "user" SET email_verified_at = created_at WHERE email_verified_at IS NULL` (solo hay datos de desarrollo y demo). El registro nuevo nace sin verificar; el seed del admin lo crea verificado.
- `consent` (reservada para DA-04, no crear aún). Por ahora el consentimiento del registro vive en columnas de `user` (versión y fecha); una tabla con historial de consentimientos queda para cuando DA-04 se decida.

**profiles**
- `area`: `id` (uuid v7), `name` (UK global en el MVP), `parent_id` (null = área raíz; autorrelación con `ON DELETE RESTRICT`), `active` (default `true`), `created_at` (`timestamptz(3)`).
- `language`: `code` (PK, ISO 639-1: `es`, `en`, `qu`…), `name`.
- `mentor_profile`: `user_id` (PK y FK a `user`, 1:1), `headline`, `bio`, `years_experience`, `country` (ISO 3166-1 alfa-2), `city`, `status`, `reviewed_by` (FK a `user`), `reviewed_at`, `rejection_reason`, `min_notice_hours` (default 24), `max_advance_days` (default 60), `search_vector` (tsvector generada, 1.6), `created_at`, `updated_at`.
- `mentee_profile`: `user_id` (PK y FK), `goals`, `education_level`, `career_stage`, `country`, `city`, `created_at`, `updated_at`.
- `mentor_area(mentor_id, area_id)`, `mentee_interest(mentee_id, area_id)`, `mentor_language(mentor_id, language_code)`, `mentee_language(mentee_id, language_code)`: claves primarias compuestas.
- `onboarding_response`: `id`, `user_id`, `question_code`, `answer` (jsonb), `version`, `created_at`. UK `(user_id, question_code)`. Las señales del matching NO viven en JSON: van en relaciones y columnas tipadas.

**scheduling**
- `availability_rule`: `id`, `user_id` (mentora o mentee), `weekday` (1=lunes … 7=domingo, ISO), `start_time`, `end_time` (`TIME(0)`, hora local), `timezone` (IANA, `varchar(64)`), `valid_from`, `valid_to` (fechas, opcionales), `created_at`. CHECK: `weekday BETWEEN 1 AND 7`; `end_time > start_time`; `timezone` no vacía; `valid_to >= valid_from` cuando ambas existen.
- `offering`: `id`, `mentor_id` (FK a `mentor_profile`), `title`, `description`, `type` (en el MVP la API solo crea `one_to_one`), `duration_minutes`, `capacity` (1 para `one_to_one`), `is_free`, `price_minor`, `currency`, `active`, `archived_at`, `created_at`, `updated_at`. CHECK: `is_free` ⇒ `price_minor = 0`; no `is_free` ⇒ `price_minor > 0`; `duration_minutes` entre 15 y 240; `capacity >= 1`; `one_to_one` ⇒ `capacity = 1`; `currency` cumple `^[A-Z]{3}$`.
- `session`: `id`, `offering_id`, `mentor_id` (denormalizado para la restricción de exclusión), `starts_at`, `ends_at`, `capacity`, `status`, `meeting_url` (enlace externo en el Hito 1), `created_at`. CHECK `ends_at > starts_at`.
- `booking`: `id`, `session_id`, `mentee_id`, `status`, `message` (nota de la mentee), `requested_at`, `responded_at`, `expires_at`, `confirmed_at`, `cancelled_at`, `cancelled_by`, `cancel_reason`, `completed_at`, `no_show_party`, `payment_required` (copia de la oferta al solicitar), `price_minor` y `currency` (copias al solicitar), `created_at`, `updated_at`.

**admin**
- `audit_log`: `id`, `actor_user_id`, `action`, `entity_type`, `entity_id`, `metadata` (jsonb), `created_at`. Solo se insertan filas; un trigger `audit_log_append_only` rechaza `UPDATE` y `DELETE` incluso por SQL directo.

**Implementado en 1.4**
- `availability_rule.start_time` y `end_time` son `TIME(0)`; la API recibe y devuelve `HH:mm`. Cada regla puede tener su propia zona IANA; si se omite, se usa `user.timezone`.
- `offering` solo se crea como `one_to_one` con `capacity = 1`. La API acepta `isFree` + `priceMinor` (entero en unidad mínima) y `currency` ISO 4217 (default `PEN`); una oferta gratuita normaliza el precio a 0 y una de pago exige precio > 0. Archivar es un borrado lógico (`active = false`, `archived_at`).
- La lectura pública de slots exige mentora `approved`, usuaria `active`, oferta `active` y no archivada. En 1.4 `SessionConflictPort` devolvía `[]`; en 1.5 lo implementa `PrismaSessionConflictAdapter` leyendo `session` no canceladas. `scheduling` obtiene el estado, la zona y la antelación con `MentorSettingsPort`, implementado sobre el servicio de `profiles`; no lee tablas de otro módulo.
- CHECKs de oferta y disponibilidad probados en `test/scheduling.e2e-spec.ts`; los slots y DST en `src/modules/scheduling/domain/slot-generator.spec.ts`.

**Implementado en 1.5**
- `session` y `booking` viven en la migración `20261030234248_add_sessions_and_bookings`, creada con `--create-only` y completada a mano con `btree_gist`, la exclusión, el índice único parcial y los CHECK que Prisma no expresa.
- Reunión en grupo (ADR-030): `offering` con `type = group` y una sola `session` creada con ella; cada lugar es un `booking` que nace `confirmed` con `expires_at = ends_at`. Una reserva nunca cambia el estado de esa `session`. El catálogo, los horarios y "Qué ofrezco" solo usan ofertas `one_to_one`.
- `session` 1:1: nace `open` con la solicitud, pasa a `cancelled` al rechazar/cancelar/vencer y a `completed` al completar o registrar no-show. `meeting_url` es un enlace externo que aporta la mentora al aceptar una reserva gratuita.
- `booking` copia `payment_required`, `price_minor` y `currency` de la oferta al solicitar. `cancel_reason` guarda también el motivo de rechazo para no añadir una columna fuera de este modelo. `expires_at` sale de `BOOKING_REQUEST_TTL_HOURS`.
- Restricciones SQL: `session_no_overlap` (`EXCLUDE USING gist` por `mentor_id` y `tstzrange(starts_at, ends_at, '[)')`, solo sesiones no canceladas), `booking_active_seat_uk` (único parcial por `(session_id, mentee_id)` en estados activos), `session_ends_after_starts_check`, `session_capacity_positive_check`, `booking_expires_after_request_check`, `booking_price_check`, `booking_currency_check`, `booking_cancel_fields_check`, `booking_no_show_party_check` y `booking_completed_at_check`.
- La creación de la reserva usa una transacción con `pg_advisory_xact_lock` por mentee y por mentora (en ese orden) para serializar R-12 y R-15; la exclusión SQL queda como red de seguridad. La reserva de una mentee sin `mentee_profile` se rechaza con `400 MENTEE_PROFILE_REQUIRED` mediante `MenteeProfilePort`, sin leer la tabla de `profiles` desde `bookings`.
- `PrismaSessionConflictAdapter` excluye las sesiones canceladas y alimenta el cálculo de slots de 1.4. Los CHECK y la exclusión se prueban en `test/bookings.e2e-spec.ts`.

**Implementado en 1.6**
- Migración `20261031002413_add_catalog_search`, creada con `--create-only`: extensión `pg_trgm`; columna generada `mentor_profile.search_vector` con pesos `A` (headline), `B` (bio) y `C` (city); índices GIN sobre `search_vector`, trigramas sobre `headline`, `bio`, `city` y `area.name`.
- Prisma no modela columnas generadas: `searchVector` se declara como `Unsupported("tsvector")?` con `@default(dbgenerated(...))` para que `prisma migrate` no intente recrearla; los índices GIN/trigramas sí se declaran en `schema.prisma`. La columna se calcula en PostgreSQL y no se escribe desde la aplicación.
- La búsqueda usa `websearch_to_tsquery('spanish', q)` y `similarity(...) >= 0.2` como respaldo para errores de tipeo. El cursor del catálogo es opaco (`base64url` de `{ rank, userId }`) y ordena por `rank DESC, userId ASC`.
- El matching no crea tablas: lee las señales tipadas de `mentor_profile`, `mentee_profile`, áreas, idiomas, ofertas y disponibilidad a través de los servicios de `profiles` y `scheduling`.

**Implementado en 1.3**
- `language.code` es `varchar(2)` en minúsculas (`CHECK`); los idiomas iniciales son `es`, `en` y `qu`.
- `mentor_profile` y `mentee_profile` permiten campos nulos mientras el perfil está en borrador. `mentor_profile.status` nace en `draft`; `min_notice_hours` y `max_advance_days` tienen defaults 24 y 60. La mentora edita `min_notice_hours` con `PUT /v1/me/profile` (`minNoticeHours`, entero de 1 a 168).
- `mentor_area` y `mentee_interest` guardan el área principal (raíz) y las subáreas elegidas. La jerarquía se valida en el servicio: la principal debe ser raíz activa y cada subárea debe ser hija activa de esa raíz.
- `onboarding_response` guarda cada respuesta con `version`; la versión vigente es `ONBOARDING_VERSION = 1`. Las respuestas se actualizan por `(user_id, question_code)`.
- Proyección de onboarding a columnas tipadas: `country`, `city`; `years_experience` toma el límite inferior del rango (`3-5` → 3, `6-9` → 6, `10+` → 10); `career_stage` guarda la etapa exacta de la mentee; `education_level` conserva la proyección gruesa (`school` → `school`, `preuniversity` → `other`, `university` → `undergraduate`, `early_career` → `career_change`) para compatibilidad. La respuesta original queda en `onboarding_response`.
- La edad no se guarda en el onboarding: se deriva de `user.birth_date` para mostrarla. Esto evita duplicar PII y datos obsoletos.
- La completitud se calcula desde `onboarding.config.ts` (preguntas `required` y respuestas no vacías). `GET|PUT /v1/me/onboarding` devuelven `completion: { complete, missing }`; `POST /v1/me/profile/submit` rechaza un onboarding incompleto con `400 ONBOARDING_INCOMPLETE`.
- Los CHECK de país (`^[A-Z]{2}$`), experiencia no negativa, antelación y versión de onboarding viven en la migración `20261024222451_add_profiles_and_audit`; `career_stage` se añadió en `20261024224250_add_career_stage` con backfill desde `onboarding_response`; `answer` y `metadata` se convirtieron a `jsonb` en `20261024224933_use_jsonb_for_json_columns`.
- Los seeds de áreas son provisionales: Ciencia, Tecnología, Ingeniería y Matemáticas con sus subáreas; el equipo de producto entregará la lista definitiva.

## Cola de correo (`email_outbox`)

- `email_outbox`: `id` (uuid v7), `kind` (plantilla, p. ej. `auth.password_reset`), `dedupe_key` (UK, opcional: encolar dos veces con la misma clave deja una sola fila), `to_address` (índice), `subject`, `body` (null salvo en `pending`), `status` (`email_status`: `pending`, `sent`, `failed`, `expired`), `attempts`, `next_attempt_at`, `locked_until`, `expires_at` (los enlaces que caducan no se envían tarde), `last_error` (solo código SMTP o clase de error, sin texto ni direcciones), `created_at`, `sent_at`. Índice `(status, next_attempt_at)`.
- CHECKs: `attempts >= 0`; solo `pending` tiene `body` y todo `pending` lo tiene; `sent_at` existe si y solo si `status = 'sent'`.
- Retención: las filas terminadas se borran a los 30 días. Al eliminar una cuenta se borran sus filas (correo actual y correo nuevo pendiente).

## Seguridad de la comunidad (`user_block`, `report`, ADR-029)

- `user_block`: PK `(blocker_id, blocked_id)`, índice `blocked_id`, CHECK que no sea la misma persona; `ON DELETE CASCADE` desde `user`.
- `report`: `id`, `reporter_id`, `reported_user_id`, `booking_id?` (FK `RESTRICT`), `reason` (`report_reason`), `details?` (≤2000), `status` (`report_status`: `open|resolved|dismissed`), `action?` (`report_action`: `none|warned|suspended`), `resolution_note?`, `resolved_by_id?`, `resolved_at?`, `created_at`. Índices `(status, created_at)`, `reported_user_id`, `reporter_id`. CHECKs: no reportarse a sí misma; abierto ⇔ sin `resolved_at` ni `action`.
- Crear una reserva revisa `user_block` en ambos sentidos dentro de la transacción con locks.

## Pagos implementados (2026-11-16, ADR-025)
- `payment`: `id`, `booking_id` UK (FK `RESTRICT`), `provider`, `provider_ref` UK (nulo hasta abrir el checkout), `status` (`payment_status`: `created|pending|paid|failed`), `amount_minor`, `currency`, `fee_bps`, `fee_minor`, `net_minor`, `idempotency_key` UK (`booking:<id>`), `checkout_url`, `paid_at`, `failed_at`, `created_at`, `updated_at`. CHECKs: `amount_minor > 0`, moneda `^[A-Z]{3}$`, `fee_bps` entre 0 y 10000, `fee_minor`/`net_minor` ≥ 0, `fee_minor + net_minor = amount_minor`, `(status = 'paid') = (paid_at IS NOT NULL)`. Migración `20261116213734_add_payments`.
- `webhook_event`: `id`, `provider`, `event_id`, `payload` (jsonb), `received_at`, `processed_at`; UK `(provider, event_id)`.
- Aún no existen `refund`, `payout` ni el ledger.

## Eliminación de cuenta (F2, provisional hasta DA-04)

Cada módulo borra o anonimiza lo suyo (`PersonalDataContributor.erase`), en este orden y en una sola transacción:

| Orden | Módulo | Qué pasa |
|---|---|---|
| 10 | bookings | Se borra el mensaje que escribió como mentee y el enlace de reunión de sus sesiones como mentora. Las reservas se conservan (la otra persona también las tiene). |
| 20 | scheduling | Se borran las reglas de disponibilidad; las ofertas se archivan (`active = false`, sin descripción). |
| 30 | profiles | Se borran respuestas del onboarding, áreas, idiomas e intereses; se vacían los campos personales del perfil; la mentora pasa a `suspended` (sale del catálogo). |
| 100 | auth | Se borran TOTP, códigos de recuperación y tokens. `user`: correo `deleted-<id>@deleted.invalid`, sin contraseña, nombres ni verificación; la fecha de nacimiento queda en el 1 de enero del mismo año (el CHECK exige una); `status = deleted`, `deleted_at`. Se audita `user.deleted` y se borran sus filas de `auth_session`. |

Se conservan: reservas, sesiones, auditoría y pagos (sin contributor en `payments` hasta decidir P-03). Antes de la transacción se exige que no haya reservas abiertas a futuro y que no sea admin; la transacción bloquea la fila del usuario (`FOR UPDATE`).

## Hitos 2 y 3: esqueleto (referencia, no implementar aún)
- **payments**: `payment` (`booking_id` UK, `provider`, `provider_ref` UK, `status`, `amount_minor`, `currency`, `fee_bps` y `fee_minor` copiados al cobrar, `net_minor`, `idempotency_key` UK), `refund`, `payout`, `webhook_event` (`provider`, `event_id`, UK `(provider, event_id)`, `payload`, `processed_at`).
- **ledger**: `ledger_account` (`code` UK, ej. `provider_clearing`, `platform_revenue`, `mentor_payable:<id>`), `ledger_transaction` (`kind`, `ref_type`, `ref_id`, `idempotency_key` UK), `ledger_line` (`transaction_id`, `account_id`, `direction` debit|credit, `amount_minor > 0`, `currency`). Ejemplo: cobro de 100 con 10 % de comisión → débito `provider_clearing` 100; crédito `mentor_payable` 90; crédito `platform_revenue` 10. La comisión del proveedor y los impuestos [a confirmar con un contador].
- **trust**: `review` (`booking_id`, `reviewer_id`, `rating` 1..5, `comment`, visibilidad), `report`, `block`.
- **messaging**: `conversation`, `conversation_member`, `message`. **media**: `file_asset` (`owner_id`, `kind`, `storage_key`, `mime`, `size`, `sha256`, `status`, `visibility`).

## Invariantes (lo que NUNCA puede romperse)
| Invariante | Protección | Evidencia exigida |
|---|---|---|
| Una mentora no tiene dos sesiones activas solapadas (R-15) | Restricción de exclusión sobre `session` | Test con dos peticiones simultáneas: una gana, otra falla |
| No se supera la capacidad de la sesión ni se repite el asiento | UK parcial `(session_id, mentee_id)` para estados activos + bloqueo `FOR UPDATE` de la sesión en transacción | Test concurrente |
| Una mentee no tiene dos reservas activas solapadas (R-12) | Comprobación en la transacción de reserva | Test |
| Solo transiciones de estado válidas | Función pura de dominio | Test de la tabla de transiciones |
| Oferta gratuita ⇒ precio 0; de pago ⇒ precio > 0 | CHECK | Test de integración |
| Gratuita no tiene pago asociado (R-07) | `payment_required = false` y el módulo payments solo reacciona a reservas de pago | Test |
| Cada transacción del ledger suma cero por moneda; las líneas son inmutables (Hito 2) | Restricción diferida y bloqueo de UPDATE y DELETE | Test de invariantes |
| Un webhook se procesa una sola vez (Hito 2) | UK `(provider, event_id)` | Test de reenvío duplicado |

SQL a mano previsto (migraciones `--create-only`): extensión `btree_gist` y restricción `EXCLUDE USING gist (mentor_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&) WHERE (status <> 'cancelled')` sobre `session`; los CHECK anteriores; en 1.6, extensión `pg_trgm`, columna `search_vector` generada e índices GIN (implementado en `20261031002413_add_catalog_search`). Prisma admite índices parciales con `where` en el schema [verificado en notas de versión; confirmar sintaxis en la documentación v7].

## Índices mínimos
`user(email)` UK · `mentor_profile(status)` · `offering(mentor_id, active)` · `session(mentor_id, starts_at)` · `booking(mentee_id, status)` · `booking(session_id, status)` · `availability_rule(user_id, weekday)` · `audit_log(entity_type, entity_id)` · `mentor_profile` GIN en `search_vector` y trigramas en `headline`, `bio`, `city` · `area` trigrama en `name`.

## Migraciones por etapa
| Etapa | Tablas nuevas |
|---|---|
| 1.1a | `area` |
| 1.2 | `user`, `auth_session`, `password_reset_token` |
| 1.3 | `language`, `mentor_profile`, `mentee_profile`, `mentor_area`, `mentee_interest`, `mentor_language`, `mentee_language`, `onboarding_response`, `audit_log` (migraciones `20261024222451_add_profiles_and_audit`, `20261024224250_add_career_stage` y `20261024224933_use_jsonb_for_json_columns`) |
| 1.4 | `availability_rule`, `offering` (migraciones `20261026161007_add_offerings_and_availability` y `20261026162005_use_time_for_availability`) |
| 1.5 | `session`, `booking` + SQL a mano (exclusión y CHECK) en `20261030234248_add_sessions_and_bookings` |
| 1.6 | `search_vector` y extensiones de búsqueda (`20261031002413_add_catalog_search`) |
| F2 | `email_verification_token`, `user_totp`, `mfa_recovery_code` + CHECKs y backfill a mano (`20261117150930_add_email_verification_and_mfa`; ADR-024) |
| F2 | `email_verification_token.new_email` + CHECK de normalización (`20261117155718_add_email_change`) |
| Piloto | `email_outbox` + enum `email_status` + CHECKs (`20261117202424_add_email_outbox`) |
| Piloto | `booking.reminder_sent_at` (recordatorio 24 h antes, una sola vez) |
| Piloto | `email_outbox.dedupe_key` UK (`20261117212848_add_email_outbox_dedupe_key`) |
| Piloto | `user_block`, `report` + enums (`20261118020105_add_trust_safety`) |
| 2 / 3 | Ver esqueleto arriba |

Regla: nunca editar una migración ya aplicada; se crea otra. Cada migración lleva un nombre descriptivo (ej. `add_area`).
