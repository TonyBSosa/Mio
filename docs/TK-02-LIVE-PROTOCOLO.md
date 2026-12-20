# TK-02 — protocolo de TikTok LIVE real

Ensayo preparado, no ejecutado. TK-02 fue integrada mediante PR #33 y publicada
el 20/12/2026: API/web en `a667b80`, ambas Live. Las trazas están disponibles en
esa versión; la salud y el despliegue no acreditan el ensayo real. Evidencia:
[publicación TK-02](TK-02-PUBLICACION.md).

## Preparación

1. Aprobar SHA, publicación y ensayo concretos. Usar los servicios existentes,
   cuentas y piezas ficticias en el entorno autorizado `mio_staging`, sin stock
   comercial ni pagos. No abrir servicios, túneles o simulación remota.
2. Verificar API/web en el mismo SHA, un proceso/captura y hora UTC. Detener el
   ensayo ante reinicio o despliegue: se pierde historial de memoria y conexión.
3. Conservar observación, acceso permitido y reservas LIVE según el perfil aprobado.
   Mantener `LIVE_CAPTURE_MODE=off`, `LIVE_PURCHASE_DETECTION_ENABLED=false`,
   `LIVE_CATALOG_POLICY_ENABLED=false`, `BUYER_LINKING_MODE=off` y
   `BUYER_CART_ENABLED=false`. La detección de cabina usa `live.cabina.captura`.
4. Vendedor con rol activo, cuenta/sesión vigentes e identidad TikTok propia de la
   misma aplicación; username oficial, LIVE público propio, consentimiento y evento
   MIO activo con sala coincidente. No renovar OAuth ni permisos por inferencia.
5. Preparar piezas ficticias disponibles `E2E-01` a `E2E-06`. Guardar selección y
   comprobar respuesta del servidor: `productosIds`, `captura=true`,
   `codigoSolo=true`, aceptación `automatica`. Marcar casillas no guarda la selección.
6. Dos compradores separados. Crear reserva no exige cuenta MIO. Recuperarla exige
   después OAuth y desafío real del sujeto; nunca asociación manual de fixtures.

## Evidencia y correlación

Tomar `processingTraceId` de la fila del comentario en la respuesta/frame privado
de cabina. Filtrar logs Render por ese `requestId` y `live_processing`. Registrar
por caso hora UTC, texto ficticio exacto, configuración, clasificación, correlación,
solicitud/estado y disponibilidad. No exportar headers, cookies, tokens, HAR completo
ni comentarios de terceros. La correlación no es identidad ni autorización.

Si el proveedor/cola descarta el mensaje y no hay fila, contrastar el intervalo UTC
de un único comentario con las trazas. No atribuir eventos ajenos. Separar mensajes
normales unos cinco segundos, salvo el ensayo concurrente. Usar piezas frescas para
los positivos: una pieza ya apartada no debe volver a reservarse.

## Casos

| Caso | Entrada/acción | Resultado esperado |
| --- | --- | --- |
| 0 | `hola LIVE` | Recepción/normalización, general, commit sin solicitud. |
| 1 | `¿E2E-01?`, después `No quiero E2E-01` | Consulta y negación, sin reserva. |
| 2 | `Mío E2E-01 E2E-02` | Ambigua; observación sin reserva automática. |
| 3 | `e2e-01` | Clara; inventario disponible; operaciones tentativas y `live_commit/confirmed`. Producto apartado con referencia exacta, `live-beta-v1` y `esPrueba=true`, incluso con comercio activo. |
| 4 | Repetir el código de la pieza anterior | Sin segunda reserva. Puede clasificarse agotado porque stock se comprueba antes de repetición del sujeto. |
| 5 | `Mío E2E-02` | Reserva por frase; precio y fechas calculados por servidor. |
| 6 | Manual; comentar `E2E-03`; después aceptar desde cabina | Primero commit `pending` y stock activo; después confirmada y pieza apartada, conservando marca LIVE. La aceptación posterior es otra operación HTTP. |
| 7 | Automática; dos compradores comentan `E2E-04` casi simultáneamente | Una confirmación, una referencia de stock y sin sobreventa. Revisar correlaciones/intentos de ambos. |
| 8 | `E2E-05!`, `Mío E2E-05 ❤️`, código con guion Unicode | Registrar texto/clasificación literal. Las dos primeras formas dan general y ambigua con las reglas actuales. No asumir equivalencia Unicode ni cambiar detector durante el ensayo. |
| 9 | Desactivar detección de cabina y comentar pieza fresca | Visible general, sin reserva. Reactivar y usar un comentario nuevo para el positivo. |
| 10 | Guardar configuración y desconectar/reconectar el mismo contexto | Persisten selección, captura, código solo y aceptación; sala coherente. |
| 11 | Recuperar mediante OAuth y desafío | Solo el sujeto acreditado ve su reserva; otro comprador no accede. La reserva sin cuenta debe existir previamente. |

No puede forzarse desde TikTok que falte username. Si ocurre, comprobar etiqueta
neutral y acreditar el sujeto mediante desafío. El contrato ausente se prueba además
en Mongo controlado; no inyectar eventos para presentarlos como captura real.

## Interpretación de etapas

| Última evidencia | Interpretación |
| --- | --- |
| Sin `live_received` | No hay recepción acreditada en el callback; revisar conexión, instancia y ventana temporal. |
| `live_dropped/LIVE_INVALID_EVENT` | Rechazo de normalización, antes de detección. Sin payload privado en logs. |
| `live_queue` y `LIVE_QUEUE_LIMIT` | Límite/cola; no demuestra fallo del código de inventario. |
| `live_context` y rechazo | Cuenta/sesión/identidad/proveedor/generación/LIVE/sala. |
| `live_detection/general` | Contrastar captura, selección guardada y texto exacto. |
| Consulta/negación/ambigua/inexistente | No autoriza reserva automática. |
| Inventario no disponible/agotado | Revisar estado y referencias, no insistir con otro texto. |
| `live_rollback`, `falloEn=live_request` | Falló origen/creación; `LIVE_VALIDATION` puede nombrar un campo permitido. |
| `live_rollback`, `falloEn=live_reservation` | Falló confirmación/inventario/auditoría de aceptación; sin commit acreditado. |
| `live_commit/pending` | La creación funcionó; aceptación manual. |
| `live_commit/confirmed`, pieza apartada | La reserva existe. Si el comprador no la ve, revisar acreditación y alcance, sin repetir compra. |
| `live_transaction_unknown` | Commit incierto. Detener el caso y verificar estado antes de cualquier repetición. No anunciar rollback confirmado. |

`tentative` no significa persistido. `intento` distingue reintentos; solo el commit
posterior a la transacción acredita éxito. Tras un rollback conocido y corregido,
usar comentario nuevo; el conector no recupera backlog automáticamente. Nunca replay
remoto manual ni reintento ciego de un commit desconocido.

En cada positivo comprobar solicitud, producto, precio, `venceEn`, marcas y referencia
exacta de stock; después del desafío, visibilidad propia. El vencimiento acelerado
se verifica con fixtures/reloj locales, sin alterar fechas productivas.

## Aceptación y cierre

Aceptar si los positivos generan una sola reserva, negativos no reservan, manual se
distingue, competencia no sobrevende y recuperación aísla compradores. Las trazas
deben localizar fallos sin datos privados. Conexión exitosa o HTTP 200 no bastan.

Ante fallo conservar correlación y resultado; no cambiar código, banderas globales,
permisos o datos durante el ensayo. El diagnóstico remoto de históricos está pendiente
por instrucción del responsable y no se reabre sin acceso confirmado.

Desconectar explícitamente el canal: cerrar la pestaña no lo detiene. Acordar aparte
limpieza de fixtures y cualquier reparación. Publicar este protocolo no acredita
su ejecución ni autoriza despliegue.
