# Vitrina: solicitud pendiente después de recargar

Corrección aplicada en saneamiento, rama `codex/cabina-captura-saneamiento`.

La vitrina guardaba las solicitudes enviadas únicamente en un Set de la instancia Angular. Al recargar se perdía ese estado y volvía a ofrecer solicitar el mismo producto, aunque el servidor rechazara el duplicado.

Ahora consulta el endpoint autenticado existente de solicitudes al cargar y actualizar el catálogo. Reconstruye las pendientes del comprador para la tienda actual, muestra «Solicitud pendiente» y no permite otro envío. Mientras consulta muestra «Comprobando solicitud…». Si falla, ofrece reintentar la comprobación y no habilita un envío sin verificar. Al cancelar o rechazar una solicitud, la siguiente actualización vuelve a permitir solicitar si la pieza sigue disponible.

Las respuestas viejas se cancelan o descartan al cambiar de tienda/comprador o al completar una creación. Un conflicto 409 vuelve a consultar el estado existente. El acceso del servidor sigue limitando los resultados al comprador autenticado; no se alteraron roles, políticas comerciales, disponibilidad ni inventario. La etiqueta general «Disponible» se conserva porque una solicitud pendiente aún no reserva la pieza.

## Archivos

- `frontend/src/app/pages/catalogo-publico/catalogo-publico.ts`
- `frontend/src/app/pages/catalogo-publico/catalogo-publico.html`
- `frontend/src/app/services/solicitud-apartado.service.ts` (tipo del vendedor ya presente en el DTO)
- `frontend/src/app/solicitudes-apartado.spec.ts`

## Pruebas dirigidas

23 aprobadas, sin fallos. Incluyen restauración de pendientes al abrir, bloqueo mientras carga, cancelación, tienda ajena, errores/reintento, cambio de comprador y recuperación después de un conflicto de duplicado.

## Navegador

Chrome real contra localhost:4200 con API simulada: envío, recarga completa, estado pendiente conservado, ausencia de un segundo botón de solicitud, cancelación y recuperación de error. Un solo POST ficticio y cero errores JavaScript. Sin crear solicitudes ni modificar datos de Atlas.

Captura: `output/vitrina-solicitud/pendiente-tras-recarga.png`; evidencia: `output/vitrina-solicitud/verificacion.json`. No requiere reiniciar la API.

## Regresión completa

Resultado en `output/vitrina-solicitud/dev-test.json` y `dev-test.log` al cierre.

Regresión oficial final: PASSED. Backend: grupos de 104, 48, 129 y 28 pruebas, sin fallos ni omisiones. Frontend: 155 aprobadas en 24 archivos. Build aprobado con 11 advertencias de presupuesto heredadas. Verificación del JavaScript servido en localhost:4200: corrección presente.
