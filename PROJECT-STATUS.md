# Estado MIO — estabilización E0 / E1.1

Módulo-8: [revisión/pendientes](docs/seguridad.md).

## MongoDB — staging Atlas validado

Bases nuevas aprobadas: mio_staging y mio_prod_v2 en el clúster existente;
base anterior intacta. Sin migraciones ni auditoría histórica para esta estrategia.
Ejecutor inicializarMongo.js con nombre/URI/host/argumento explícitos, rechazo de
datos previos, 19 modelos/índices, commit/abort y limpieza por IDs técnicos propios.
Plantilla mongo-init.env.example; copias privadas en .local ignoradas por Git.
14 pruebas dirigidas aprobadas, cero fallos/omisiones; incluye replica set local
desechable y repetición sin datos de negocio. No se conectó Atlas, no se modificaron
servicios comerciales, no se crearon cuentas/fixtures ni se repitió regresión completa.
El responsable confirmó Atlas mio_staging: PASSED, cleanup DELETED, 19 colecciones.
COMMERCE_ENABLED=false. Publicación autorizada solo en develop.
Arranque local: iniciarStaging.js --start-staging reutiliza tres archivos privados,
JWT local persistente y proveedores reales. API localhost:3000, Angular localhost:4200.
DEV intacto; cuenta, catálogo y recorridos permitidos listos para prueba manual.
Confirmaciones/comprobantes siguen bloqueados; mio_prod_v2 no inicializada aquí.
Sin conexiones Atlas ni regresión completa. Consumo: N/D.

## Supabase — Storage real validado (03/12/2026)

Ejecutor probarStorageSupabase.js y plantilla sin credenciales preparados.
El responsable confirmó ejecución real en mio-staging / comprobantes:
status PASSED, cleanup DELETED y siete comprobaciones satisfactorias.
Privacidad/carga, acceso público rechazado, URL firmada/contenido, vencimiento,
renovación, error controlado y eliminación confirmados con imagen ficticia.
Evidencia comunicada por el responsable; no se repitió la conexión externa.
Configuración privada .local/supabase-staging.env excluida de Git.
11 pruebas locales previas aprobadas con red/espera simuladas; no repetidas.
COMMERCE_ENABLED=false; sin Mongo, servicios comerciales, Render ni producción.
Pendiente autorización entre compradores mediante API MIO en staging integral
con Mongo aislado y cuentas ficticias. Esta prueba administrativa no la acredita.
Commit/push autorizados solo a origin/develop; verificar Actions del SHA publicado.
Procedimiento y evidencia: docs/COMPROBANTES_STORAGE.md. Consumo: N/D.

## Comercio — publicado apagado

Origin/develop 62aa82e, Actions aprobado; COMMERCE_ENABLED=false. Cancelar/recrear
pendientes apagadas aprobado; sin migrar históricos. Activación bloqueada hasta
resolver cierre ordenado de compromisos, históricos y validación externa.
Regresión previa: 279 Node, 138 Angular; cero fallos/omisiones. Build con 11 avisos
CSS. Repetición afectada: 14 aprobadas. Main/Render/bases productivas intactos.

## Brevo — integrado

Origin/develop b6be60d, Actions aprobado. TextContent y enlaces directos validados
por el responsable. SMTP/bandeja DEV conservados; Render no modificado.
Variables: docs/PUBLICACION.md.

## Base integrada e identidad

Roles: ACCOUNT_ROLE_SWITCHING_ENABLED=false; User._id, roles históricos y vínculos
conservados. Evidencia: docs/integracion/ROLES-COMERCIAL.md. Estabilización E0/E1.1
integrada y aceptada; historial en docs/integracion/*estabilizacion-e1.1.json.
Pendientes visuales: UX-BACKLOG.md; continuidad: docs/diagnostico/estabilizacion.md.
Main y producción independientes. Rama de trabajo: develop, mio-saneamiento/MIO.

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

## Validación histórica

Integración 7.8: 250 Node, 128 Angular y smoke 13/13 aprobados; ocho avisos CSS.
Evidencia: docs/integracion/tests-integracion-7.8.json y
smoke-vitrina-integracion-7.8.json. Proveedores simulados, DEV detenido y flags
apagados al cierre. Producción independiente.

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
