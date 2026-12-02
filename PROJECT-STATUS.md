# Estado compacto de MIO develop y candidata 7.8

Actualizado: 02/12/2026, America/Tegucigalpa.
Base compartida: develop / origin/develop, 47ffb0d (cierre de integración UX/UI).
Candidata: codex/7.8-multirrol-tiktok, worktree independiente incremento-7-8/MIO.
Commit de entrega: consultar git log -1. Main y producción independientes.

## Base funcional conservada

La base saneada 7bac97e recibió únicamente los cherry-picks auditados UX/UI 01
(15b46d7) y UX/UI 02 (0ddb861). Su publicación develop y CI quedaron registradas
en el cierre 47ffb0d. No se fusionaron ramas antiguas. La candidata 7.8 parte de
esa referencia, sin integración de vuelta a develop.

## Incremento 7.8

Identidad permanente: User._id y referencias comerciales existentes. roles es
aditivo y opcional; su ausencia conserva el rol histórico. Sesion.activeRole
selecciona comprador/vendedor por sesión, validado contra capacidades persistentes.
Habilitar otro rol exige consentimiento y contraseña local o autenticación OAuth
reciente (cinco minutos). No se concede admin por autoservicio. Administración
reemplaza capacidades y revoca sesiones al cambiar el rol.

TikTok se vincula a la cuenta de correo autenticada mediante contraseña vigente,
autorización explícita, OAuth verificado y dos pruebas independientes del popup.
El callback no escribe el vínculo; complete exige misma cuenta y sesión local.
La transacción revalida credenciales, actividad, verificación y sesión, audita y
respeta índices únicos de sujeto/namespace y Union ID. Username no acredita
identidad. Un sujeto ajeno o revocado no se reasigna ni fusiona. No se modifican
reservas, compras, ventas, inventario ni historial para vincular o alternar roles.

Frontend mínimo: /cuenta, enlaces desde los shells, cambio de rol y consentimiento
para vincular. Sin rediseño, estilos nuevos, dependencias ni cambios de workflows.
OAuth y captura reales permanecen deshabilitados; pruebas con proveedores simulados.

## Validación

Regresión final npm run dev:test: 250 registros Node y 128 pruebas Angular,
cero fallos y cero omisiones locales; build aprobado con ocho avisos CSS heredados.
Identidad Mongo aislada: 40 registros, incluidos diez casos 7.8; OAuth dirigido:
seis casos y autorización HTTP existente. Angular dirigido: cinco pruebas TikTok
y cuatro de cuenta. Smoke general: 8/8; vitrina simulada: 13/13.
Evidencia: docs/integracion/tests-7.8.json, smoke-7.8.json, smoke-vitrina-7.8.json
y INCREMENTO-7.8.md. Reportes históricos del runner restaurados.

Graphify AST local (2.313 nodos) y rg localizaron identidad, sesiones y consumidores;
índice/cachés y configuración privada excluidos de Git. Dependencias existentes
reutilizadas sin instalación ni actualización. Tokens/cache, llamadas, archivos
abiertos y tiempo de localización: N/D.

## Pendientes y límites

Esperar aprobación antes de integrar a develop. No desplegar ni modificar main.
Validación OAuth real end-to-end requiere autorización específica y perfil Sandbox
vigente; no se activó para este incremento. Cuentas duplicadas previas no se fusionan:
conservan titularidad e historial y requieren un procedimiento futuro independiente.
Transacciones e índices de identidad de 7.6 siguen siendo prerrequisitos de MongoDB.
UX-BACKLOG.md conserva sus dependencias previas sin iniciar; presentación avanzada
corresponde a Antigravity.
