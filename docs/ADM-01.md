# ADM-01 — administración y seguridad de cuentas

Estado al 05/12/2026: ADM-01 y el rediseño publicados en origin/develop; GitHub Actions aprobado. Integración por avance rápido desde codex/adm-01. Base: referencia local origin/develop 773e971. Rama codex/adm-01, worktree mio-adm-01/MIO. No se trasladaron modificaciones sin commit del worktree de staging. Los cambios concurrentes de staging permanecen en su worktree; esta integración no los incorpora ni los sustituye.

## Alcance y contratos

La ruta Angular /admin/usuarios incorpora el rediseño de Antigravity y ofrece búsqueda, filtros, páginas, ficha, acciones e historial. No permite crear cuentas, editar credenciales o capacidades, asignar admin, dar bajas ni suplantar. El CRUD anterior devuelve 405; los servicios legados de escritura también están retirados.

API, siempre con autenticación y rol activo admin:

| Método y ruta | Contrato |
| --- | --- |
| GET /api/usuarios | page (1), limit (20, máximo 100), q (máximo 100 caracteres), rol, estado, verificado |
| GET /api/usuarios/:id | Ficha explícita sanitizada |
| GET /api/usuarios/:id/historial | page y limit; orden descendente por fecha e ID |
| POST /api/usuarios/:id/acciones/:accion | motivo obligatorio, entre 5 y 500 caracteres; hasta únicamente para suspender |

Acciones: bloquear, desbloquear, suspender, banear, revocar-sesiones, reenviar-verificacion, recuperar-password. hasta es un instante ISO UTC terminado en Z, futuro y hasta 366 días. La interfaz convierte la hora local a UTC.

Filtros: rol cliente/vendedor/admin consulta capacidades persistentes; estado activo/bloqueado/suspendido/baneado/baja; verificado si/no. La búsqueda por nombre/correo es literal y admite ID exacto. El listado excluye bajas históricas salvo filtro explícito. Respuesta paginada: items, page, limit, total. Los actores y fechas de auditoría proceden del servidor, nunca del cuerpo recibido.

## Restricciones y consistencia

Las acciones vuelven a comprobar cuenta, capacidades y sesión administrativa dentro de la transacción. Cualquier cuenta con capacidad admin o rol histórico admin queda protegida de todas las acciones ordinarias de ADM-01. Su administración requiere un procedimiento separado; puede seguir usando sus flujos propios de acceso.

Bloquear/suspender/banear establece estado inactivo, conserva ID y referencias y desactiva el perfil vendedor. Se conserva su visibilidad previa para restaurarla al desbloquear o vencer la suspensión. El baneo es permanente dentro de ADM-01; no equivale a borrado ni tiene una acción de reversión ordinaria. Las bajas históricas tampoco se reactivan.

Estado, perfil, invalidación de sesiones y auditoría se confirman juntos mediante transacción MongoDB con majority. Un fallo revierte todo. La versión de credenciales cambia para invalidar emisiones de sesión en carrera; las sesiones se eliminan y no resucitan al desbloquear. Los enlaces anteriores de recuperación/verificación también quedan invalidados por versión. No se escriben productos, clientes, compras, ventas, reservas ni comprobantes.

Un worker administrativo por proceso comprueba vencimientos cada segundo mientras Mongo está conectado. Usa transacciones y guardas para producir una sola auditoría de sistema por vencimiento. Login, middleware, ficha y lectores públicos afectados también reconcilian vencimientos por demanda. Si falla persistencia, la cuenta continúa restringida; no se anuncia desbloqueo sin auditoría. No se modificó externalIdentityService ni se habilitó OAuth.

## Correos y resultado real

Reutiliza recuperacionService, verificacionService y correoService: cuotas compartidas con autoservicio, tokens hasheados, vencimiento, consumo único y envío al correo registrado. Con EMAIL_PROVIDER=brevo usa el adaptador Brevo existente; DEV conserva su bandeja simulada. No se configuraron credenciales ni se enviaron correos reales en este incremento.

Primero se confirma una intención pendiente en auditoría. Después del commit se ejecuta el servicio existente, vinculado al ID y versión observados, y finalmente se registra el resultado. Mongo y el proveedor no comparten transacción.

- aceptado: el proveedor aceptó el destinatario; no acredita entrega al buzón.
- simulado: capturado por la bandeja DEV, sin envío real.
- omitido: cuota, cuenta o prueba dejaron de ser elegibles.
- fallido: rechazo de autenticación/cuota o configuración inválida confirmados.
- desconocido: timeout, red o respuesta sin confirmación suficiente.
- pendiente: no se persistió un resultado final, incluido cierre del proceso durante el envío.

No se reenvían automáticamente acciones administrativas. Los reintentos internos existentes de SMTP se limitan a casos en que consta no aceptación; Brevo no tiene reintentos ni fallback. Ante pendiente/desconocido, revisar historial y proveedor antes de repetir. No se guardan enlaces, tokens, contraseñas ni respuestas privadas del proveedor en auditoría. Solicitar recuperación no cambia la contraseña ni revoca sesiones: lo hace el flujo existente cuando el titular consume el enlace.

## Prueba manual pendiente

No se inició DEV ni se alteró la instancia de staging. En una ventana coordinada, con los puertos DEV disponibles, utilizar exclusivamente dev:setup, dev:start y dev:seed del nuevo worktree; nunca el arranque normal. Cada worktree mantiene perfil privado propio: no copiar .env ni .local de staging. No ejecutar dev:reset ni tocar datos ajenos. Usar fixtures sintéticos y dev:mailbox para enlaces simulados.

1. Tras dev:start, ejecutar npm run dev:admin:prepare. Crea únicamente el administrador sintético de esta instalación DEV, con clave aleatoria en .local/admin-access.json; nunca imprime la clave ni modifica cuentas existentes. Consultar ese archivo en el editor y entrar en http://127.0.0.1:4207/admin/usuarios. Las cuentas comprador/vendedor están en .local/dev-access.json. No compartir esos archivos. Buscar por ID/nombre/correo, paginar y filtrar comprador/vendedor/estado/verificación.
2. Consultar ficha e historial. Intentar acción sin motivo/confirmación; debe rechazarse. Verificar que la cuenta admin no ofrece acciones.
3. Con otra sesión fixture, bloquear y comprobar rechazo; desbloquear y exigir nuevo login. Revisar perfil y referencias conservadas.
4. Suspender hasta una hora cercana; comprobar reactivación y una acción de sistema al vencer. Banear otra cuenta desechable y comprobar que no puede desbloquearse.
5. Revocar sesiones de una cuenta activa sin cambiar su contraseña. Reenviar verificación pendiente y solicitar recuperación: consultar resultado simulado y usar el enlace desde la bandeja. Reutilizarlo debe fallar.
6. Revisar fecha, actor y motivo de cada acción. Confirmar que las reservas e inventario no cambiaron por la restricción.

Prerrequisitos para una futura revisión en otro entorno: Mongo con transacciones y permisos de auditoría/perfiles/sesiones, colección auditorias_administrativas y sus índices, índice de vencimientos en usuarios. La inicialización externa de bases no se ejecutó ni se modificó; su inventario de modelos deberá revisarse antes de una futura publicación autorizada. El envío Brevo real y la entrega requieren validación separada autorizada.

## Evidencia dirigida (04/12/2026)

- admin-account.test.js: 16 aprobadas con replica set desechable en loopback 27198 y correo simulado; incluye autorización, rollback, carreras, baneo, vencimiento, consumidores públicos, recuperación de un uso y resultados ambiguos.
- Credenciales, recuperación y verificación standalone: 28 aprobadas en almacenamiento desechable, entorno sintético y puerto 27191; cuotas, CAS, compatibilidad y enlaces anteriores.
- Permisos, errores, integridad referencial y transportes de correo/Brevo: 21 aprobadas con mocks.
- Ajustes de consistencia y solicitudes: 5 aprobadas. Primer intento HTTP bloqueado por sandbox EACCES; repetición loopback autorizada aprobada.
- Angular usuarios.spec.ts: 5 aprobadas con --watch=false y filtro --include confirmado; compilación de la plantilla incluida.

- Preparación manual DEV (admin-dev-prepare.test.js): 4 aprobadas; guarda de instancia, cuenta nueva, idempotencia y rechazo de cuentas existentes distintas. El comando no se ejecutó contra una base.

Total: 74 Node y 5 Angular, sin fallos ni omisiones en las ejecuciones finales. No se ejecutaron dev:test, regresión completa, smoke general, build productivo ni revisión visual en navegador. Aviso preexistente de Mongoose sobre opción new en pruebas de verificación. Sin proveedores reales, migraciones ni datos privados. Sin merge/push/despliegue. Consumo de entrada/salida/cache, llamadas, archivos abiertos y tiempo de localización: N/D.

Siguiente paso: completar las pruebas manuales indicadas en el cierre de integración antes de considerar producción. Identidades externas, gestión OAuth, estadísticas avanzadas y operaciones masivas continúan fuera de alcance.

## Integración del rediseño (05/12/2026)

Antigravity trabajó en antigravity/adm-01-ux en el mismo worktree, con los cambios de ADM-01 todavía sin commit. Se registraron por separado el núcleo (3b245ae), presentación (be932ea), consumidores/pruebas afectados (aa8bf2c) y corrección de la expectativa multirrol (c89e176). codex/adm-01 los integra por avance rápido desde 773e971; no se fusionaron ancestros antiguos ni cambios sin commit de staging.

El rediseño afecta usuarios.css/html/ts y sus pruebas: tabla adaptable, ficha lateral, confirmaciones y etiquetas. Reutiliza exactamente los contratos de UsuarioService y la API existente; no añade endpoints ni privilegios. Los indicadores usan exclusivamente el conjunto completo ya cargado y no suponen estadísticas globales con páginas parciales. La integración asegura apertura de diálogos tras renderizar, impide cambiar de cuenta/acción durante una solicitud y no ofrece correos mientras la cuenta está restringida. Sin nuevas funcionalidades de ADM-02.

Revisión de seguridad: rol activo y sesión revalidados en servidor, cuentas administrativas protegidas, motivo obligatorio, DTO sanitizado, cambios de cuenta/perfil/sesiones y auditoría en transacción. La API conserva las respuestas 405 del CRUD retirado. No se modificaron rutas ni servicios de identidades externas. Correos siguen fuera de transacción; la interfaz mantiene la distinción aceptado/simulado/desconocido y no reintenta automáticamente.

Validación nueva con npm run dev:test: 92 pruebas unitarias Node; 78 transaccionales; 127 reservas/consumidores en runner anidado; 28 de credenciales. Total Node: 325, cero fallos/omisiones. Angular: 149 aprobadas, incluidas 11 del módulo integrado. Build de producción aprobado, también comprobado por separado; 12 avisos de presupuesto (11 estilos, 1 bundle inicial), ninguno bloqueante. No se alteraron presupuestos ni dependencias para ocultar avisos. Evidencia: [tests-adm-01.json](integracion/tests-adm-01.json), con commit de código validado y verificación de árbol sin cambios posteriores.

La regresión hizo necesario actualizar la expectativa de 19 a 20 modelos por la auditoría nueva, incluir el wrapper local del inicializador sin omitirlo y conservar capacidades en la prueba multirrol. El inicializador descubre modelos dinámicamente; no fue necesario modificar su implementación ni conectarlo a Atlas. Los informes históricos regenerados por pruebas se conservaron fuera de Git y se restauraron a su versión anterior.

El responsable confirmó bloqueo/desbloqueo manual en DEV. No se repitió esa validación ni se dan por aprobadas las demás pruebas manuales: suspensión/vencimiento, baneo, revocación, verificación y recuperación, además de correos administrativos reales y entrega, continúan pendientes antes de producción. Main, Render, bases productivas, configuración privada y los otros worktrees no se modificaron. Se compararon sus huellas de HEAD, estado, diff y archivos sin seguimiento.

La revisión automática rechazó inicialmente staging amplio y pidió justificar lectores públicos y suites existentes. Se continuó con archivos explícitos y diffs auditados: solo reconciliación de vencimientos y expectativas del CRUD retirado. Tras acreditar que staging permanecía idéntico, se registraron esos ajustes; no quedó alcance bloqueado. GitHub Actions Pruebas MIO aprobado sobre 8b1cca77578c0ad9a7d085d29745bc5e12241d65: [ejecución 47534776284](https://github.com/TonyBSosa/Mio/actions/runs/47534776284). Evidencia: [ci-adm-01.json](integracion/ci-adm-01.json). El cierre documental se publica aparte y vuelve a ejecutar el mismo workflow. Consumo de entrada/salida/cache y tiempos de localización: N/D.

### Aislamiento del test de login en CI

La ejecución documental [47535017437](https://github.com/TonyBSosa/Mio/actions/runs/47535017437), sobre c412682, detectó un rechazo NG04002 hacia dashboard en login.spec.ts: sus 149 pruebas pasaban, pero el test de enlaces heredaba una sesión y dejaba una navegación sin manejar. Se corrigió exclusivamente la configuración del test con AuthService no autenticado y estado TikTok simulado; no cambió login.ts ni la autenticación de la aplicación. Las 149 pruebas Angular volvieron a aprobarse sin errores no manejados. El cierre con esta corrección vuelve a ejecutar CI; la ejecución por SHA final se consulta en [Pruebas MIO de develop](https://github.com/TonyBSosa/Mio/actions/workflows/pruebas.yml?query=branch%3Adevelop).
