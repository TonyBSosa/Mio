# Estado compacto de MIO — estabilización E0 / E1.1

## Comercio — publicación autorizada, apagado (03/12/2026)

Base b6be60d; COMMERCE_ENABLED=false. Aprobado cancelar/recrear pendientes creadas
apagado. Sin migraciones ni reclasificación automática de históricos.
Antes de activar: separar suspensión de nuevas operaciones y resolución segura
de compromisos existentes. El flag hoy congela ambos; no aprobar bloqueos
indefinidos. Pendiente implementar/probar cierre ordenado con reservas y comprobantes.
Corregidos bloqueo del vendedor por estado/rol del titular y cobertura del runner.
Regresión previa: 279 Node, 138 Angular, cero fallos/omisiones; build correcto,
11 avisos CSS. Repetición afectada: 14 aprobados. No repetir regresión local.
Evidencia: docs/integracion/revision-comercio-produccion.json. Supabase/staging real
pendiente. Commit/push solo a origin/develop; comprobar Actions después.
Sin main, Render ni bases productivas. Consumo: N/D.

## Brevo — integrado

Origin/develop b6be60d, Actions aprobado. TextContent y enlaces directos validados
por el responsable. SMTP/bandeja DEV conservados; Render no modificado.
Variables: docs/PUBLICACION.md.

## Decisión comercial: roles temporalmente deshabilitados (03/12/2026)

Cambio en develop, base da072dc; commit/push autorizados, incluidos tres commits
UI previos. Aceptación manual confirmada. Reversibilidad apagado/activo/apagado:
41 Mongo/HTTP, 3 backend y 11 Angular aprobados, sin cambios adicionales de código.
ACCOUNT_ROLE_SWITCHING_ENABLED conserva default false. DEV apagado para roles y
experimentos. Identidades/vínculos conservados; 6 cuentas DEV, 0 multirrol previas.
Regresión y smoke 8/8 aprobados. Informe: docs/integracion/ROLES-COMERCIAL.md.
Publicar solo origin/develop y verificar Actions; main/producción excluidos.

## Estabilización E0 / E1.1 (integrada)

Entorno privado validado; bandeja DEV en memoria con guardas de Host/origen/capacidad,
rotación y limpieza propia. Regresión histórica: 255 registros Node, 128 Angular,
cero fallos/omisiones y ocho avisos CSS; smoke HTTP 11/11 y seguridad 14/14.
Aceptación manual confirmada. Evidencia: docs/integracion/*estabilizacion-e1.1.json.
H2–H10 no iniciados; pendientes visuales en UX-BACKLOG.md.
Continuidad y diseño: docs/diagnostico/estabilizacion.md.

## Base integrada anterior (evidencia histórica)

Actualizado: 02/12/2026, America/Tegucigalpa.
Base anterior: develop / origin/develop, 47ffb0d (cierre de integración UX/UI).
Integrado con aprobación explícita: 6569a8a, codex/7.8-multirrol-tiktok.
Rama de entrega: develop; worktree mio-saneamiento/MIO.
Commit documental de cierre: consultar git log -1. Main y producción independientes.

## Base funcional conservada

Base saneada 7bac97e con UX/UI 01 (15b46d7), UX/UI 02 (0ddb861) y 7.8
(6569a8a) integrados con aprobación. Sin fusión de ramas antiguas.

## Incremento 7.8

Identidad User._id permanente; roles aditivo con herencia del rol histórico y
Sesion.activeRole validado por capacidades. Autoservicio cliente/vendedor con
consentimiento y reautenticación; nunca admin. La decisión comercial superior lo
deshabilita temporalmente. Administración conserva sus restricciones y revocación.
TikTok usa OAuth verificado, contraseña, consentimiento, misma cuenta/sesión y dos
pruebas del popup. No se fusionan sujetos por username ni se reasigna titularidad.
Arquitectura, transacciones y evidencia completa: docs/integracion/INCREMENTO-7.8.md.

## Validación

Regresión final repetida en develop integrado: npm run dev:test aprobó 250 registros
Node y 128 pruebas Angular, cero fallos y cero omisiones locales. Build correcto con
ocho avisos CSS heredados. Cobertura de seguridad, roles, vinculación, compatibilidad
histórica, inventario y reservas incluida en la suite existente, sin nueva auditoría.
Smoke de vitrina repetido: 13/13 con Mongo/HTTP locales y proveedor SIMULATED.
Evidencia nueva: docs/integracion/tests-integracion-7.8.json y
smoke-vitrina-integracion-7.8.json. Evidencia original de la candidata conservada;
reportes históricos reescritos por el runner restaurados. DEV detenido y demo apagada;
LIVE_CAPTURE_MODE=off, BUYER_TIKTOK_LOGIN_ENABLED=false. Publicación autorizada solo
en develop; GitHub Actions Pruebas MIO se verifica sobre el SHA final publicado.

## Pendientes y límites

Integración y publicación de develop aprobadas y ejecutadas en este cierre.
No desplegar ni modificar main o producción; ninguna aprobación de integración
habilita proveedores reales.
Validación OAuth real end-to-end requiere autorización específica y perfil Sandbox
vigente; no se activó para este incremento. Cuentas duplicadas previas no se fusionan:
conservan titularidad e historial y requieren un procedimiento futuro independiente.
Transacciones e índices de identidad de 7.6 siguen siendo prerrequisitos de MongoDB.
UX-BACKLOG.md conserva sus dependencias previas sin iniciar; presentación avanzada
corresponde a Antigravity.
