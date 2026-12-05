# Estado compacto de MIO — integración ADM-01

## Integración autorizada (05/12/2026)

ADM-01 y el rediseño de Antigravity integrados localmente en codex/adm-01 desde origin/develop 773e971. Antigravity trabajó en antigravity/adm-01-ux, en este mismo worktree. Commits: núcleo 3b245ae, UX be932ea, lectores/pruebas aa8bf2c y compatibilidad multirrol c89e176. Sin arrastrar ramas antiguas. Publicado en origin/develop como 8b1cca7; GitHub Actions Pruebas MIO aprobado (ejecución 47534776284). CI documental posterior detectó contaminación de sesión en login.spec.ts (NG04002); aislada solo en el test, 149 Angular reaprobadas. Consultar git log -1 y CI por SHA final.

Listado paginado, búsqueda/filtros, ficha, bloqueo/desbloqueo, suspensión temporal, baneo permanente, revocación total de sesiones, correos e historial con motivo. Rediseño: tabla adaptable, ficha lateral y confirmaciones; contratos HTTP conservados. Apertura tras renderizar y bloqueo de cambio de cuenta durante acciones pendientes verificados. Indicadores derivados solo de los datos completos cargados; no hay API nueva ni ADM-02.

CRUD anterior retirado (405), sin contraseñas directas ni asignación ordinaria de roles. Administradores protegidos. Correo idéntico conserva verificación; capacidades no se truncan. Restricciones conservan User._id, referencias e historial comercial; no cancelan reservas ni liberan inventario. Estado/perfiles/sesiones/auditoría transaccionales. Correos fuera de transacción: aceptación no acredita entrega, resultados ambiguos no autorizan reenvío automático.

## Validación

npm run dev:test aprobado: 325 Node (92 unitarias, 78 transaccionales, 127 anidadas, 28 credenciales), 149 Angular; cero fallos/omisiones. Incluye 11 pruebas del módulo rediseñado. Build productivo aprobado con 12 avisos de presupuesto, sin errores. Ajustadas expectativas antiguas de 19/20 modelos y pérdida de capacidades; wrapper de inicialización local incluido. Ninguna conexión Atlas/proveedor real ni actualización de dependencias. Evidencia y contratos: docs/ADM-01.md y docs/integracion/tests-adm-01.json.

El responsable validó manualmente bloqueo/desbloqueo en DEV. Las demás pruebas manuales y los correos administrativos reales siguen pendientes antes de producción. No se ejecutó smoke sobre las fixtures manuales; consumidores públicos, reservas y vencimientos están cubiertos por los wrappers aislados.

## Preservación y límites

Los cambios sin commit de staging, checkout principal y worktree visual anterior permanecen intactos, comprobados mediante huellas de HEAD/status/diff/archivos no rastreados. No se copiaron .env/.local ni se reinició DEV. La publicación integra únicamente ADM-01 y su UX; no publica el trabajo pendiente de staging.

Main, Render y bases productivas independientes. TikTok real detenido; servicios/rutas de identidades externas intactos. ACCOUNT_ROLE_SWITCHING_ENABLED=false conservado. Base saneada e incrementos anteriores registrados en docs/integracion/INCREMENTO-7.8.md y ROLES-COMERCIAL.md. Inicializador descubre 20 modelos; no se inicializó ni migró ninguna base externa.

Siguiente paso: completar validaciones manuales pendientes antes de considerar producción. CI y evidencia: docs/integracion/ci-adm-01.json. No iniciar ADM-02. Consumo entrada/salida/cache y métricas de localización: N/D.
