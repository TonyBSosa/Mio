# Comercio Visual Public — cierre y publicación controlada

## Integración y alcance

Rama `integration/ux-ui-04-public`, base develop `30a8be9`, integración previa `7dad230`. Cherry-picks auditados sin conflictos: `7c7d9ab` → `38432cf` y `17984f2` → `b48a88d`. Ramas originales intactas. El código coincide con el cierre 04C.5 de Antigravity; no se optimizó CSS adicional ni se cambiaron presupuestos.

Se preservan [contratos y archivos compartidos](INTEGRACION-UX-UI-04-PUBLIC.md), [alcance A](TIENDAS-PUBLICAS-A.md) y [auditoría](AUDITORIA-TIENDAS-PUBLICAS-04C3.md). `/tiendas` pública reutiliza template/CSS de exploración; `/cliente/inicio` protegida. DTO sanitizados, operaciones autorizadas y retorno seguro de login conservados. Sin B, 04D ni funcionalidades nuevas.

## Validación local de b48a88d

Evidencias en [regresion.json](integracion/comercio-visual-public/regresion.json).

| Comprobación | Resultado |
|---|---|
| dev:test backend unitario | 174 aprobadas |
| Wrappers Mongo aislado | 89 aprobadas |
| Reservas internas transaccionales | 167 aprobadas, separadas del conteo de wrappers |
| Credenciales/recuperación/verificación Mongo | 28 aprobadas |
| Angular completo | 272 aprobadas, 39 archivos |
| Build de producción incluido en dev:test | Aprobado, 11 avisos CSS |
| dev:smoke | 8/8 |
| dev:smoke:vitrina | 13/13 |
| Responsive navegador real | 77 comprobaciones, 7 anchos, sin overflow horizontal de documento |
| PWA local | 62 hashes SHA-1 verificados, API sin caché/dataGroups |

Sin fallos ni omitidas. Runners cubren privacidad/seguridad, cuentas/roles, tiendas inactivas/ocultas, productos ocultos LIVE, aislamiento de compradores, autenticación, reservas, pedidos, comprobantes, URLs directas y retorno de login. Mongo real local con propiedad verificada; proveedores simulados. Solo se preparó un LIVE sintético convencional necesario para el smoke general; vitrina lo cerró por el flujo existente. No se usaron proveedores/datos de producción.

Navegador: bienvenida, tiendas, vitrina, login, legales y 404; comprador entra en cliente/inicio; visitante llega a login; vendedor a dashboard. Dashboard/productos/pedidos conservan DM Sans operativa. Skip-link visible por teclado (opacity 1, top 46px); un main en exploración pública. Capturas de datos sintéticos y responsive.json conservados. Persisten títulos heredados privados y limitaciones de foco documentadas previamente; no se declara WCAG completo.

## Compatibilidad y puerta de publicación

Producción observada antes del push: ambos servicios en `9045e40df2e3893c3bf7c43f6cb20d78aff2c9c1`, rama develop, Auto-Deploy **Off**, verificado en panel Render.

- Web: https://mio-web.onrender.com, servicio `srv-dbjc29fb9u1s73djso60`, deploy `dep-dcf07rnf3r2c73f9ev80`.
- API: https://mio-api-ahq2.onrender.com, servicio `srv-dbjbr1p42hec73cilof0`, deploy `dep-dcf0e9vf3r2c73fa4adg`.

PUBLIC_API_URL comprobada en panel: API anterior + `/api`. Salud y role-policy previas 200; multirrol apagado. No hay diferencias de modelos, índices, configuración de arranque, lockfiles ni backend/server.js frente al SHA desplegado. No se requieren variables nuevas, migraciones ni inicialización. Se mantienen variables/secretos/JWT/servicios existentes.

Código efectivo: perfil render-sandbox, base **mio_staging**, bucket comprobantes; no aplicar ejemplos históricos mio_prod_v2 de PUBLICACION.md. Guardas de arranque sin cambios validan host/base, réplica e índices antes de escuchar, con autoIndex/autoCreate apagados. Salud vigente y ausencia de cambios en esas guardas acreditan compatibilidad; no se consultaron documentos directamente en Mongo de producción.

No se empaquetan .local/.env/bases/accesos DEV: Render compila frontend y arranca backend desde sus directorios existentes. Tests/documentos no ejecutan semillas al arrancar. Sin cambios de build/arranque/variables.

Antes de publicar: reconfirmar origin/develop, publicar candidata y esperar Actions; integrar explícitamente en develop sin tocar main; esperar Actions del SHA definitivo; desplegar manualmente ese SHA en ambos servicios. Registrar IDs y smoke público. No declarar publicación hasta observar ambos Live y comprobaciones satisfactorias.

## Rollback preparado

1. Fallo crítico previo: no desplegar. Auto-Deploy permanece Off.
2. Regresión crítica: Deploys del servicio afectado → deploy previo **9045e40** indicado arriba → Rollback. Restaurar ambos si la incompatibilidad cruza frontend/API. Alternativa: Manual Deploy → Deploy a specific commit → SHA completo anterior.
3. No restaurar/borrar DB ni regenerar JWT/secretos/flags: no hay migraciones. Un login OAuth interrumpido se reinicia sin duplicar cuentas/solicitudes. Verificar salud, bienvenida, autenticación y navegación tras rollback.
4. Retirada de develop mediante revert explícito en rama correctiva, validación y publicación; nunca force-push/reset compartido. Revertir backend recuperaría también la privacidad anterior: registrar ese compromiso y mantener A cuando la regresión sea exclusivamente visual.
5. PWA: verificar actualización/recarga y manifest recuperado; una pestaña con shell antiguo no acredita rollback.

## Deuda y límites

Once avisos CSS aceptados, 8 kB aviso/12 kB error intactos. Catalogo 11.66 kB, dashboard 11.96 kB, usuarios 11.95 kB. Sin optimización adicional.

Pendientes: lectores de pantalla reales, dispositivos físicos y CWV de campo p75 en Render/red móvil. No se declara WCAG completo ni métricas de campo aprobadas. Métricas locales previas corresponden a 8c07a7d y no se atribuyen a 04C.5. Producción se prueba en solo lectura, sin crear cuentas/apartados/pedidos/comprobantes/correos reales. La continuidad transaccional se acredita en DEV; no se suplantan usuarios reales.

Consumo real de tokens/cache/llamadas/tiempo de localización: N/D.

## Publicación observada — 14/12/2026

Candidato **35f09815024813f3751e42f029e28e7304692140** integrado en develop por avance rápido desde 30a8be9, sin tocar main ni las ramas originales. Actions aprobadas: [candidata](https://github.com/TonyBSosa/Mio/actions/runs/49282856262) y [develop](https://github.com/TonyBSosa/Mio/actions/runs/49283118631). La documentación posterior de cierre no modifica el código desplegado; la etiqueta de release apunta expresamente al SHA desplegado 35f0981.

Render confirmó ambos servicios **Live en 35f0981**, despliegues manuales del mismo SHA:

- [Frontend](https://dashboard.render.com/static/srv-dbjc29fb9u1s73djso60/deploys/dep-dcftr8nf3r2c73a33qu0).
- [Backend](https://dashboard.render.com/web/srv-dbjbr1p42hec73cilof0/deploys/dep-dcftqr8m7kps73fjnf1g).

Variables, secretos, JWT, DB y procesos existentes preservados. Sin inicialización ni migraciones. Compilación Render satisfactoria, manteniendo deuda CSS. Rollback anterior 9045e40 permanece disponible; no se ejecutó porque no se observó regresión crítica.

### Hosting, PWA y smoke de producción

Se detectó la divergencia heredada de cabeceras indicada en operacion.md: el servicio estático no tenía reglas personalizadas. Se aplicaron exactamente las **26 reglas ya versionadas en render.yaml**, comparando todos sus paths/nombres/valores antes de guardar; no se cambió el código, build, variables, Auto-Deploy ni servicios. [Verificación HTTP posterior](integracion/comercio-visual-public/produccion-headers.json): CSP frame-ancestors none/object-src none/base-uri self, X-Frame-Options DENY, Referrer-Policy no-referrer; manifest/worker no-cache; login y cliente/inicio noindex/nofollow/noarchive. HSTS y nosniff configurados según el contrato existente. Para revertir únicamente este ajuste de hosting, eliminar las reglas agregadas en Headers (estado anterior: ninguna); valorar que eso reintroduce la deuda de seguridad previa. El rollback de código no revierte por sí mismo las reglas del servicio.

[Smoke HTTP sin efectos en datos](integracion/comercio-visual-public/produccion-http.json): salud 200, multirrol apagado, rutas comerciales protegidas rechazan anónimos con 401 antes de lógica de negocio, rewrites estáticos válidos, manifest/worker servidos, **62 hashes PWA correctos**, API fuera de caché y tres familias de fuentes externas accesibles. Ese informe se tomó antes de aplicar las cabeceras y conserva honestamente los valores iniciales; produccion-headers.json acredita su corrección posterior.

[Navegador](integracion/comercio-visual-public/produccion-browser.json): bienvenida pública con fotografía cargada y Newsreader/DM Sans/IBM Plex Mono disponibles tras aplicar las cabeceras. Capturas [escritorio](integracion/comercio-visual-public/produccion-desktop.jpg) y [móvil](integracion/comercio-visual-public/produccion-mobile.jpg). Antes de identificar el efecto de expiración se recorrieron tiendas y vitrina sin sesión, productos/disponibilidad y solicitud anónima → login con volver local válido; cliente/inicio → login. No se completaron operaciones comerciales ni se usaron credenciales reales.

**Límite de solo lectura:** el código existente de GET catálogo aplica expiración de reservas; GET explorar aplica expiraciones administrativas. La navegación ya realizada pasó por esos flujos: no se puede certificar ausencia absoluta de efectos automáticos en DB. La revisión automática rechazó repetir esos GET en el smoke HTTP por contradecir la instrucción de no alterar datos comerciales. Se detuvieron las consultas adicionales y se solicitó decisión al responsable; no se sorteó el rechazo. Los contratos/privacidad de API y las transacciones completas se acreditan con pruebas aisladas sobre el código desplegado. La continuidad de cuentas se apoya en esas pruebas y en conservar JWT/esquemas/configuración; no se acredita mediante login de personas reales en producción.

El registro y control **runtime** del service worker en producción quedaron acreditados mediante el diagnóstico servido por el propio worker Angular en `/ngsw/state`, tras inicializar el shell público: estado **NORMAL**, una versión instalada, un cliente controlado y cero errores registrados en esa observación. El hash activo **37b84dac309ea6be7880cef29f3dac6c74c151ce** coincide con SHA-1 de JSON.stringify del manifest servido. [Evidencia runtime](integracion/comercio-visual-public/pwa-runtime.json). Esta comprobación resuelve la limitación inicial de inspección de DevTools; HTTP, hashes y cache-policy también aprobados. Permanecen pendientes lectores de pantalla, dispositivos físicos y CWV de campo; no se declara WCAG ni CWV completos.

DEV propio permanece disponible en http://127.0.0.1:4207; demo temporal expirada, flags experimentales apagados por defecto. Producción: [bienvenida](https://mio-web.onrender.com/bienvenida), [tiendas](https://mio-web.onrender.com/tiendas), [salud](https://mio-api-ahq2.onrender.com/api/salud). Entrega identificada por el release [Comercio Visual Public](https://github.com/TonyBSosa/Mio/releases/tag/comercio-visual-public), apuntando al SHA desplegado; verificar su existencia en el cierre externo. Sin B, 04D ni nuevas funcionalidades.

### Actualización: consultas y expiraciones autorizadas

El responsable autorizó expresamente continuar con las consultas públicas y sus expiraciones automáticas existentes. Tras esa autorización se ejecutó el [smoke API acotado](integracion/comercio-visual-public/produccion-api.json): **3 tiendas, 2 eventos, 3 catálogos y 15 productos**. Aprobados: contratos de campos públicos, ausencia de campos privados/administrativos, no-store/CORS, búsqueda y límite de entrada, preferencias de precio/WhatsApp y disponibilidad. Una tienda sin nombre comercial permanece sin nombre en los DTO de directorio y vitrina; no se incorporó un nombre personal.

El bloqueo anterior queda resuelto por la autorización explícita y el resultado PASSED, sin eludir la revisión automática. Solo se usaron GET; no hubo POST/PATCH/DELETE ni creación/confirmación/cancelación de operaciones comerciales. No se accedió directamente a registros privados para atribuir expiraciones individuales. Permanecen los límites de no realizar login de personas reales, lectores de pantalla, dispositivos físicos y CWV de campo; la comprobación runtime del worker se resolvió con la evidencia indicada arriba.

Release Comercio Visual Public publicado y verificado en GitHub, etiqueta comercio-visual-public apuntando a 35f09815024813f3751e42f029e28e7304692140. Cierre documental 04cde56 aprobado en Actions de develop [49286780954](https://github.com/TonyBSosa/Mio/actions/runs/49286780954); las actualizaciones documentales posteriores conservan el mismo código desplegado.
