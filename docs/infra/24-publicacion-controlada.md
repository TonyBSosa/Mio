# Centro de Control | Publicación controlada

24 de diciembre de 2026 · Preparación local · Producción pendiente de autorización

## Candidato y alcance

release/infra-controlada reúne origin/develop df5b9a6 y origin/main cfadb2e en 939c12b. El cambio 6cf4857 incorpora INFRA y los ajustes de cierre hasta dfebe22 de forma selectiva. 5cb2095 controla la activación, las escrituras, los contadores por intervalo y la preparación del esquema. Conservar integration/infra-centro-control para el trabajo comercial. Evitar fusionarla completa porque incluye recuperación de carrito ligada al estado de reservas y experimentos de identidad del módulo 11.

Quedan fuera los cambios locales en docs/integracion de academic-flow-7.7.1.json, deferred-flow-7.7.1.json y demo-7.3.json (solo measuredAt), y tests-adm-01.json (regeneración sobre bbef2b9 que pierde validatedCodeCommit y sourceTreeVerifiedUnchanged). La evidencia posterior permanece en docs/infra/lab-reports/cierre/regression.json de la rama integrada.

Se preservaron modelos comerciales, carrito, autenticación, observación y pedidos de develop. Pruebas locales dirigidas sobre el candidato con 51 backend y 23 frontend aprobadas, incluida preparación repetible en Mongo desechable. Compilación build:deploy correcta con 11 avisos CSS. Sin nuevas pruebas sostenidas.

## Antes de autorizar cualquier publicación

1. Abrir [API](https://dashboard.render.com/web/srv-dbjbr1p42hec73cilof0) y [web](https://dashboard.render.com/static/srv-dbjc29fb9u1s73djso60). En Events registrar SHA completo e ID de cada despliegue Live, fecha, rama y posibilidad de rollback. Confirmar que coinciden los dominios. Verificar Settings → Build & Deploy → Auto-Deploy en Off, previews desactivadas y ausencia de hooks, workflows o Blueprint que desplieguen al publicar ramas o abrir PR. Históricamente ambos seguían develop. Si difiere algo, parar y revisar antes de hacer push. Evitar cambios de rama o configuración que disparen despliegues.
2. Comparar cada SHA Live con el candidato. Las referencias históricas a667b80 (API) y e62301e (web) requieren confirmación. Si la API sigue en a667b80, las ramas remotas ya incluyen 8997f60 (límite máximo de la ventana OAuth de 8 a 24 horas) y 7523871 (Cabina TK-03). Detener la promoción y recortar el candidato para conservar la política y comportamiento efectivos. Tampoco avanzar si se perderían cambios comerciales activos.
3. Revisar Environment y grupos vinculados sin exportar secretos. Confirmar Node 24, API con raíz backend, build npm ci, inicio npm start y Health Check Path /api/salud. Web con raíz frontend, build npm ci && npm run build:deploy, salida dist/mio/browser, rewrite /* a /index.html y PUBLIC_API_URL=https://mio-api-ahq2.onrender.com/api.
4. Comparar el perfil previsto NODE_ENV=production, MIO_BETA_PROFILE=render-sandbox, APP_URL y CORS_ORIGINS con https://mio-web.onrender.com, TRUST_PROXY_HOPS=1, JWT_SECRET estable de 48 caracteres o más, MONGO_URI y MIO_BETA_DB_HOST coincidentes, Brevo y Supabase de comprobantes. Confirmar administrador activo, sesión vigente y correo local incluido en MIO_BETA_ALLOWED_EMAILS. Conservar permisos y COMMERCE_ENABLED actuales. Si hay diferencias, detenerse antes de editar.
5. Verificar LIVE_CAPTURE_MODE=off y BUYER_LINKING_MODE=off. Comprobar en false ACCOUNT_ROLE_SWITCHING_ENABLED, RESERVAS_PRUEBA_HABILITADAS, LIVE_PURCHASE_DETECTION_ENABLED, BUYER_TIKTOK_LOGIN_ENABLED, BUYER_CART_ENABLED y LIVE_CATALOG_POLICY_ENABLED. MIO_TIKTOK_IDENTITY_EXPERIMENT y MIO_IDENTITY_DIAGNOSTICS ausentes o false. Conservar TIKTOK_*, EULER_API_KEY, MIO_OAUTH_UNTIL, acceso y restricciones de observación. Sin beta comercial ni altas de servicios.
6. Registrar CPU, RSS, latencia p95, 5xx, conexiones, almacenamiento y operaciones Mongo en una ventana comparable de cinco minutos. Evitar reinicios durante capturas, eventos o transacciones sensibles.

## Atlas antes de la etapa 1

El arranque valida incluso con INFRA apagado. Requiere 22 modelos previos y 10 colecciones infra_* con 15 índices declarados adicionales, incluidos índices únicos y TTL. Confirmar el destino real por separado. El script solo admite mio_staging. Parar si el nombre o el host difieren. Nunca ejecutar inicializarMongo en producción.

Desde la raíz del candidato, con dependencias instaladas, utilizar un proceso aislado fuera de Render. Definir NODE_ENV=test, COMMERCE_ENABLED=false, MIO_DB_INIT_DATABASE=mio_staging, MIO_DB_INIT_HOST con el host Atlas confirmado y MIO_DB_INIT_URI desde un gestor de secretos con mongodb+srv, la misma base, retryWrites=true y w=majority. Excluir MONGO_URI, JWT_SECRET, MIO_DEV_PROFILE, BREVO_API_KEY, SUPABASE_*, SMTP_HOST, SMTP_USER, SMTP_PASSWORD y TIKTOK_*. Estas variables de preparación nunca se ponen en el servicio.

- Ejecutar node backend/src/scripts/prepararInfra.js --check con permisos de lectura de datos y metadatos. READY (0) exige 32 modelos validados. BLOCKED (1) exige resolver la causa. PENDING (2) enumera las colecciones pendientes.
- Solo ante PENDING, con autorización específica para Atlas, respaldo recuperable y ventana sin escritores INFRA, ejecutar node backend/src/scripts/prepararInfra.js --apply-infra con permisos limitados. Añade colecciones faltantes e índices en colecciones nuevas o vacías. Si falla puede quedar preparación parcial. Repetir --check y exigir READY. Nunca borrar datos ni reconstruir índices comerciales. Verificar además permisos efectivos de la API para lectura y escritura de INFRA.

## Sincronización autorizada

Revalidar origin/main y origin/develop justo antes de publicar. Si cambiaron, reconciliar y comprobar diferencias. Publicar primero la rama candidata tras autorización y revisar CI. Avanzar develop por fast-forward o PR protegido. Comparar el árbol resultante con el aprobado. Promover a main con autorización explícita, respetando protecciones y sin force push. Usar el SHA completo aprobado disponible en la rama vinculada de cada servicio. Si un PR genera otro SHA, registrar y verificar el árbol antes de desplegar. Las ramas locales antiguas pueden actualizarse después en sus respectivos directorios limpios mediante fast-forward.

## Ejecución en Render tras autorización de despliegue

Mantener INFRA_METRICS_ENABLED=true e INFRA_SAMPLE_INTERVAL_MS=15000 en la API. Antes de cada avance revisar Events, Logs y Metrics. Observar cinco minutos de tráfico comparable por etapa. Si faltan datos para evaluar, mantener la etapa.

| Etapa | INFRA_ENABLED | INFRA_PERSISTENCE_ENABLED | Operación y condición de avance |
|---|---|---|---|
| 1 | false | false | API → Environment → Save only. Manual Deploy → Deploy a specific commit → SHA completo → Deploy Commit. Conservar web actual. Exigir Live, GET https://mio-api-ahq2.onrender.com/api/salud 200 con ok=true, /api/admin/infra/runtime 404, inicio de sesión y consulta comercial correctos. |
| 2 | true | false | API → Environment → Save and deploy. Exigir salud, runtime 401 sin sesión, 403 con rol ajeno, 200 con admin y Cache-Control no-store. Solo GET/HEAD para admin, mutaciones bloqueadas con 403. Confirmar muestras HTTP y Mongo por intervalo sin nuevos buckets. Después desplegar en web el commit aprobado por Manual Deploy → Deploy a specific commit. Verificar /admin/centro-control/resumen con sesión admin y acceso denegado para otros roles. |
| 3 | true | true | Solo API → Environment → Save and deploy. Confirmar salud, mismos controles de acceso y al menos dos ciclos de persistencia de 60 s con tráfico. Revisar fechas, totales sin duplicación, errores de escritura, TTL y crecimiento de infra_telemetry_buckets. |

## Detención y reversión

Umbrales operativos propuestos. Detener inmediatamente por exposición de datos, acceso indebido, fallo de salud, reinicios, errores de índices, regresión de autenticación o comercio, cambio de restricciones o escrituras inesperadas. Volver atrás si se repiten 5xx nuevos o si CPU, RSS o p95 empeoran más de 20 % durante cinco minutos con carga comparable. Alertar al 80 % de memoria contratada (410 MiB para 512 MiB) o del presupuesto de telemetría de 35 MiB. Revertir al 90 %. En etapa 3 retroceder también por dos ciclos perdidos con tráfico o duplicación.

- Fallo de persistencia → volver a true/false en API con Save and deploy. Confirmar que cesan las escrituras.
- Fallo de colectores → volver a false/false y restaurar la web anterior si ya expone el menú. Ante exposición cortar acceso de inmediato.
- Fallo de arranque o regresión de versión → Events → despliegue exitoso anterior → Rollback y confirmar en cada servicio afectado, primero web si ya cambió y luego API. Comprobar SHA, variables restauradas, grupos vinculados, Auto-Deploy, salud, autenticación, pedidos y restricciones. Registrar hora, motivo e IDs. El rollback de Render deja Atlas intacto. Conservar colecciones e índices.

Consultar [despliegues](https://render.com/docs/deploys), [variables](https://render.com/docs/configure-environment-variables) y [rollback](https://render.com/docs/rollbacks).
