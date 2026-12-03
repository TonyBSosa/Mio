# Estado compacto de MIO — estabilización E0 / E1.1

## Correo Brevo — cierre autorizado (03/12/2026)

Commit/push autorizados exclusivamente a origin/develop. EMAIL_PROVIDER=brevo,
BREVO_API_KEY privada y MAIL_FROM; HTTPS/443, textContent y
contactPixelTrackingConsent=false por destinatario. SMTP conserva su alternativa.
El responsable confirmó ambos mensajes recibidos con enlaces directos a 127.0.0.1,
sin sendibt2; tokens sintéticos rechazados correctamente. Entrega/formato validados;
autenticación productiva aún no probada.
BREVO_CLICK_TRACKING_DISABLED mantiene default false; true confirma la validación
al configurar Render. Sin cambios de variables privadas.
Autenticación/MongoDB/frontend/adaptadores DEV intactos. Deadline 20s, errores
sanitizados y sin reenvíos ambiguos. CLI sintético conserva guardas, tokens internos
y restauración de excepción temporal.
Seis pruebas Brevo aprobadas; regresión previa de correo 22/22, sin fallos/omisiones.
Sin repetirlas en este cierre; comprobar Actions tras push.
Variables y evidencia: docs/PUBLICACION.md. Main y producción excluidos. Consumo: N/D.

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
