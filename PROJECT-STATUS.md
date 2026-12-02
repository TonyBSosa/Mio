# Estado compacto de MIO develop

Actualizado: 02/12/2026, America/Tegucigalpa.
Base anterior: develop / origin/develop, 47ffb0d (cierre de integración UX/UI).
Integrado con aprobación explícita: 6569a8a, codex/7.8-multirrol-tiktok.
Rama de entrega: develop; worktree mio-saneamiento/MIO.
Commit documental de cierre: consultar git log -1. Main y producción independientes.

## Base funcional conservada

La base saneada 7bac97e recibió únicamente los cherry-picks auditados UX/UI 01
(15b46d7) y UX/UI 02 (0ddb861). Su publicación develop y CI quedaron registradas
en el cierre 47ffb0d. Sobre esa base se integró exclusivamente el commit aprobado
6569a8a mediante fast-forward, sin conflictos ni cambios funcionales adicionales.
No se fusionaron ramas antiguas ni se modificaron dependencias o workflows.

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

Graphify AST local (2.313 nodos) y rg localizaron identidad, sesiones y consumidores;
índice/cachés y configuración privada excluidos de Git. Dependencias existentes
reutilizadas sin instalación ni actualización. Tokens/cache, llamadas, archivos
abiertos y tiempo de localización: N/D.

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
