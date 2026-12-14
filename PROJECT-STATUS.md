# Estado compacto de MIO — Módulo 9 y respaldos automáticos

## Base publicada

Develop publicado en 9045e40; conserva candidata M9 1fe761d y TK-01 2610fcb con
ambos historiales. GitHub Actions aprobado en esa publicación. Checkout principal,
main, ramas ajenas y configuración de Render conservados. Colección de notificaciones
e índices aditivos preparados en Atlas con autorización; no se eliminaron documentos.

## Respaldos reales (13/12/2026)

Rama codex/m9-respaldos-automaticos desde origin/develop 9045e40. Mecanismo separado
en scripts/backup, sin modificar scripts/dev/backup.cjs ni sus guardas sintéticas.
Solo lee mio_staging y bucket privado comprobantes de Supabase. Reutiliza AES-256-GCM,
funciones de integridad e inventario M9-05; formato cifrado por bloques para archivos
grandes. Clave aleatoria y credenciales en directorio local privado fuera de Drive.
No se publicaron claves ni se introdujeron dependencias o servicios.

La tarea Windows MIO-Respaldo-Diario quedó registrada y habilitada a las 20:00 de
Honduras, StartWhenAvailable, recuperación al iniciar sesión, reintentos y exclusión
de ejecuciones simultáneas. Usa copia estable del ejecutor/Node/herramientas en
LocalAppData/MIO/Backups/runtime y dependencias instaladas existentes; no depende
de cambiar de rama. Requiere sesión de usuario abierta para la unidad virtual Drive.
Destino: G:/Mi unidad/MIO-Backups/mio_staging. OneDrive descartado por el responsable.

Primer respaldo real desde la tarea: 23 colecciones y 1 objeto privado, 16,9 segundos;
resultado 0. Cifrado primero local, verificado, copiado a Drive y vuelto a verificar.
Los tres archivos cifrados se observaron en Google Drive web. El log registra esta
comprobación manual como CLOUD_CONFIRMED/REMOTE_PRESENCE, distinta de la verificación
local automática. No se integró la API Google ni se afirma comprobación remota diaria.
Retención de siete días distintos, reemplazando copias previas del mismo día solamente
tras obtener copia nueva íntegra; solo elimina paquetes propios, nunca datos fuente.

## Validación y operación

20 pruebas dirigidas aprobadas, sin fallos ni omisiones; incluyen guardas M9-05,
corrupción/truncamiento, clave equivocada, paginación Storage, cambios concurrentes,
retención y registros seguros. Prueba desde la tarea confirma acceso a G: y cifrado;
verificación adicional del paquete real aprobada. git diff --check ejecutado.
Sin nueva regresión de UI ni cambios comerciales/API. Integridad no equivale a un
ensayo de restauración real: ese ensayo no se realizó en este alcance.

Registros locales: LocalAppData/MIO/Backups/runs.jsonl y scheduler.log. Mantener Drive
iniciado y acceso Atlas para la IP vigente; una autorización temporal puede caducar.
Respaldar la clave por separado en un medio offline. Sin push/merge/despliegue nuevos.
Cierre M9-08C autorizado: integrar/publicar respaldos en develop y publicar semana-9.
Documentos docs/operacion.md y docs/bitacora/semana-9.md separan pruebas locales,
confirmaciones reales del responsable, alertas configuradas sin recepción acreditada,
restauración sintética y respaldo real. Se recuperaron métricas históricas M9-02/M9-08A;
no se atribuyen al commit integrado. Cuatro URLs académicas y recursos PWA respondieron
200; salud ok true. Cabeceras/caché Render no coinciden totalmente con render.yaml:
pendiente operativo documentado, sin cambiar servicios. Se conserva LCP pendiente,
monitoreo remoto Angular no configurado y ensayo de restauración formato real 2 no realizado.
Siguiente paso autorizado: publicar commit final, esperar Actions y etiquetar/release
semana-9 sobre ese mismo SHA. No iniciar otro ciclo de desarrollo. Consumo: N/D.

## Tiendas públicas — alcance A (13/12/2026)

Rama codex/auditoria-tiendas-publicas, base 30a8be9; auditoría 3f5924b;
implementación 9649d9c. /tiendas pública, /cliente/inicio conserva guards; endpoints
existentes y contratos tipados. Sin fallback personal; perfil inactivo, cuenta
inadmisible y catálogo huérfano rechazados. DTO explícitos, modalidades desactivadas
vacías, URLs HTTPS y preferencias respetadas. Retorno comercial interno validado;
consultas opcionales no bloquean el sitio. Sin modelos/índices nuevos; B pendiente.
Contrato: docs/TIENDAS-PUBLICAS-A.md. Antigravity intacto; compatibilidad funcional
con su TS/HTML/CSS probada (8). Vitrina Mongo/HTTP desechable: 13 aprobadas.
Regresión final: ver docs/integracion/tests-tiendas-publicas-A.json.
Smoke dev:smoke:vitrina pendiente: puertos DEV ocupados por otra instancia;
arranque propio rechazado, instancia ajena conservada y demo propia apagada.
Siguiente paso: revisar integración conjunta y ejecutar smoke. No merge,
push ni despliegue. B requiere aprobación independiente. Consumo: N/D.
