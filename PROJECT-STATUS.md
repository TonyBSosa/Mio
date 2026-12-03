# Estado compacto de MIO — estabilización E0 / E1.1

## Decisión comercial: roles temporalmente deshabilitados (03/12/2026)

Cambio en develop, base da072dc; commit/push autorizados, incluidos tres commits
UI previos. Aceptación manual confirmada. Reversibilidad apagado/activo/apagado:
41 Mongo/HTTP, 3 backend y 11 Angular aprobados, sin cambios adicionales de código.
ACCOUNT_ROLE_SWITCHING_ENABLED conserva default false. DEV apagado para roles y
experimentos. Identidades/vínculos conservados; 6 cuentas DEV, 0 multirrol previas.
Regresión y smoke 8/8 aprobados. Informe: docs/integracion/ROLES-COMERCIAL.md.
Publicar solo origin/develop y verificar Actions; main/producción excluidos.

## Estado actual de estabilización

Worktree/rama TonyBSosa/mio-estabilizacion autorizados desde bf262de.
Enmienda de AGENTS.md aplicada; develop/main intactos.
E0: configuración DEV privada propia creada y validada, sin copiar secretos;
archivos privados ignorados por Git. Node y binario MongoDB disponibles.
E1.1/H1 implementado: bandeja sintética DEV en memoria, capacidad privada renovada,
guardas HTTP y apertura mediante dev:mailbox. npm ci autorizados, hooks revisados,
lockfiles intactos. Cinco pruebas específicas y 13 consumidoras aprobadas.
Smoke HTTP 11/11, incluido acceso con clave nueva y rechazo de clave/sesión anteriores.
Seguridad 14/14: Host/origen/capacidad, limpieza propia al detener en Windows,
rotación y mensajes vacíos tras reinicio. Usuario confirmó aceptación manual.
Evidencias y regresión final: docs/integracion/*estabilizacion-e1.1.json.
Bloqueo de puertos resuelto por el propietario, sin intervenir otro worktree.
E1.1 en cierre local; integración a develop requiere aprobación del commit concreto.
Regresión final: 255 Node, 128 Angular, sin fallos/omisiones; ocho avisos CSS heredados.
DEV propio activo; capacidad anterior invalidada. H2–H10 no iniciados.
Dos pendientes UX para Antigravity registrados sin implementar en UX-BACKLOG.md.
Continuidad, backlog, diseño aprobado y evidencia: [estabilización](docs/diagnostico/estabilizacion.md).
Sin agentes, push, merge, despliegues, AWS ni cambios productivos.
Consumo de IA/cache, archivos abiertos y tiempo: N/D.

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
