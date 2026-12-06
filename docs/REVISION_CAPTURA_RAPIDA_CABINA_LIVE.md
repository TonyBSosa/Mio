# Revisión de captura rápida en Cabina Live

Fecha: 3 de diciembre de 2026 (America/Tegucigalpa).

Rama: `codex/cabina-captura-rapida`, creada desde `develop` (`773e971`). Cambios locales para revisión; sin integración, despliegue ni modificaciones a datos reales.

## Resultado funcional

- Buscador del servidor por código/SKU o nombre, completo o parcial, sin distinguir mayúsculas ni acentos. Escapa caracteres de expresiones regulares y prioriza códigos exactos.
- Páginas de cinco resultados; «Anterior» y «Siguiente» reemplazan la página visible sin acumular filas. Filtro de categoría combinable con texto. Miniatura opcional, código, nombre, precio y disponibilidad. Debounce de 300 ms, cancelación de HTTP anterior y control de versión de respuesta; estados de carga, vacío, error y reintento. Flechas, Enter y Escape disponibles.
- Tarjeta del artículo seleccionado con código, precio, cantidad, disponibilidad, subtotal y «Quitar». Quitar o sustituir conserva compradora, pago, entrega y nota; no escribe inventario. El total vuelve a cero al quitar.
- «+ Nuevo artículo» abre el modal con el formulario extraído del catálogo. «Guardar y seleccionar artículo» crea el producto y lo selecciona; no crea un pedido ni reserva inventario. Cancelar no escribe registros.
- Protección de doble clic en productos y pedidos. El modal conserva una `Idempotency-Key` entre reintentos; el servidor compara la huella de los datos y recupera el mismo registro. Dos creaciones concurrentes con la misma clave producen una sola pieza.
- Si el cliente rápido ya se creó y el pedido falla, el siguiente intento reutiliza ese cliente.

## Decisiones y compatibilidad

El modelo vigente es de piezas únicas. Se muestra cantidad 1 en la tarjeta y se conserva esa validación en el servidor; no se añadieron cantidades iniciales de inventario que el modelo prohíbe. El precio proviene del artículo elegido y deja de mostrarse como campo editable en la captura. El backend conserva su regla existente de precio acordado finito y no negativo, sus transacciones y sus controles de disponibilidad; no se impone igualdad con el precio de catálogo a otros flujos.

La nueva consulta `GET /api/productos/disponibles?q=...&pagina=...&categoria=...` utiliza la identidad autenticada del vendedor y reutiliza el listado comercial de inventario, incluidos pedidos y reservas heredadas. Consulta un sexto resultado para determinar `hayMas`, pero devuelve como máximo cinco. Ordena antes de consultar relaciones comerciales, aplica orden estable y limita el tiempo de consulta a cinco segundos. El listado completo de Productos mantiene su contrato anterior.

El formulario compartido conserva código opcional/autogenerado, nombre, categoría, precio, descripción, disponibilidad e imagen. Un artículo creado como reservado o inactivo se guarda en catálogo y se informa que debe activarse para seleccionarlo; no reemplaza la selección anterior por una pieza no disponible.

La idempotencia agrega dos campos internos opcionales al modelo de producto y un índice único parcial por vendedor y operación. Los campos no se publican en JSON. Antes de una futura integración/despliegue se debe acreditar la creación del índice `{ vendedorId: 1, registroOperacion: 1 }`: la garantía de concurrencia requiere ese índice. Fue creado y probado en la base desechable.

Se corrigió también un desbordamiento de un píxel causado por el texto accesible de las notificaciones: se fija su posición horizontal sin ocultar información a lectores de pantalla.

No hay nuevas dependencias de ejecución ni cambios en autenticación, roles o integraciones experimentales de TikTok. Para las capturas se utilizó Playwright instalado únicamente en `tmp/browser-tools`, fuera de los manifiestos del proyecto.

## Backend

- `node --test --test-reporter=tap`: **103 aprobadas, 0 fallidas, 19 omitidas** por requerir configuración específica de integración.
- `MIO_RESERVAS_MONGOD="C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe"` y `node --test --test-reporter=tap test/reservas-aisladas.test.js`: **129 aprobadas, 0 fallidas, 0 omitidas** en el runner interno; wrapper aprobado.
- MongoDB local real, replica set desechable y servicios externos simulados. Incluye 1.200 piezas, búsquedas completas/parciales, acentos compuestos/descompuestos, prioridad exacta, paginación sin repeticiones y primera/última página del catálogo grande, aislamiento entre vendedores, piezas inactivas/asignadas/reservadas y referencias heredadas. Verifica también creación concurrente y reintentos idempotentes, conflicto por cambio de datos y privacidad de los campos internos.
- Regresión comercial: transacciones, competencia por última pieza, pedidos, reservas, vencimientos, comprobantes, carrito y consistencia.

## Frontend

- `npm test -- --watch=false`: **150 aprobadas en 24 archivos**, sin fallos.
- Las nuevas pruebas cubren debounce, respuestas viejas, paginación, teclado, carga/error/vacío, destrucción del buscador, selección/eliminación/sustitución, conservación de compradora y nota, modal, cancelación, validación, doble clic, clave estable de reintento y cliente rápido después de conflicto.

## Build

- `npm run build`: **aprobado**, con `NG_BUILD_MAX_WORKERS=2` y `CI=true` para estabilizar los procesos de compilación en este equipo.
- Se mantienen advertencias de presupuesto del paquete inicial y varias hojas de estilo. No se elevaron los presupuestos para ocultarlas. Angular utiliza las fuentes de Google ya declaradas por el proyecto durante la compilación.

## Interfaz y capturas

Chrome real contra la compilación final de producción, con API interceptada y datos exclusivamente ficticios. Validado a **320, 768, 1024 y 1440 px**, sin desbordamiento horizontal ni errores JavaScript. Se verificaron paginación, selección por teclado, conservación de datos, cancelación y creación desde Cabina; también la creación desde el módulo de Productos mediante el formulario compartido. Esta revisión visual usa API simulada; la persistencia, disponibilidad y concurrencia se acreditan por separado con MongoDB real.

Capturas y evidencias locales en `output/cabina-live/`:

- `busqueda-escritorio.png`
- `seleccion-escritorio.png`
- `nuevo-articulo-escritorio.png`
- `seleccion-320.png`
- `seleccion-768.png`
- `nuevo-articulo-movil.png`
- `verificacion.json`
- `backend-tests-final.log`, `mongo-tests-final.log`, `frontend-tests-final.log`, `frontend-build-final.log`

## Archivos modificados

Backend:

- `backend/src/controllers/productoController.js`
- `backend/src/models/productos.js`
- `backend/src/repositories/productoRepository.js`
- `backend/src/routes/productoRoutes.js`
- `backend/src/services/productoService.js`
- `backend/test/producto-busqueda.test.js` (nuevo)
- `backend/test/reservas-aisladas.test.js`

Frontend:

- `frontend/src/app/pages/live-activo/live-activo.ts`, `.html`, `.css` y `.spec.ts` (pruebas nuevas)
- `frontend/src/app/pages/productos/productos.ts` y `.html`
- `frontend/src/app/services/producto.service.ts`
- `frontend/src/app/shared/buscador-articulos/buscador-articulos.ts`, `.html`, `.css` y `.spec.ts` (nuevos)
- `frontend/src/app/shared/producto-form/producto-form.ts`, `.html` y `.css` (nuevos)
- `frontend/src/app/shared/ui/toast-host/toast-host.ts`
- Este informe.

## Límites y riesgos para revisión

- Las coincidencias parciales usan expresiones regulares sobre el subconjunto del vendedor. No se añadió un motor de búsqueda ni una migración de datos; no se presenta como un benchmark para catálogos de millones de piezas.
- La paginación por número es estable con un catálogo sin cambios. Si se insertan o retiran piezas mientras se cargan páginas, pueden desplazarse resultados; una nueva búsqueda refresca la lista y el servidor vuelve a validar la pieza al crear el pedido.
- La tarjeta refleja disponibilidad en el momento de selección. Una venta concurrente puede agotarla; la transacción existente rechaza el pedido y conserva los datos para que el vendedor elija otra pieza.
- El índice de idempotencia debe existir antes de habilitar esta versión en un entorno compartido.

## Traslado y activación en saneamiento — 03/12/2026

Aplicado en `C:/Users/Tony_/.codex/worktrees/mio-saneamiento/MIO`, rama `codex/cabina-captura-saneamiento`, conservando los cambios previos de arranque de staging y su registro en PROJECT-STATUS.md. El frontend existente en localhost:4200 recompiló y sus archivos servidos contienen el buscador, la tarjeta y el modal.

Con autorización explícita del usuario se creó y verificó únicamente el índice único parcial `vendedorId_1_registroOperacion_1` en Atlas `mio_staging` y se reinició el proceso local de la API. Cero documentos de negocio modificados por esta activación. Comercio, autoservicio multirrol e integraciones experimentales permanecen apagados. No se modificó producción.

Validación oficial en destino: `npm run dev:test`, resultado PASSED. Grupos: 104 pruebas unitarias, 48 pruebas transaccionales, 129 pruebas internas de reservas/comercio, 28 de credenciales Mongo y 150 Angular; cero fallos u omisiones. Build aprobado con 11 advertencias de presupuesto. Salud de API por 127.0.0.1:3000: 200; interfaz localhost:4200: 200; buscador sin sesión: 401. No se crearon ventas ni fixtures en Atlas. Los smokes con fixtures de DEV 3007 no se ejecutaron porque ese perfil no está iniciado.

El runner `scripts/dev/test.cjs` clasifica la nueva prueba de búsqueda dentro de Mongo, habilita la prueba existente de inicialización exclusivamente en un MongoDB local desechable y limita Angular a dos procesos. La prueba del catálogo grande verifica búsquedas sobre 1.200 piezas, páginas sucesivas de un subconjunto y primera/última página del catálogo, evitando 241 consultas redundantes que excedían el límite del wrapper en destino.

Evidencias de destino: `output/cabina-live/saneamiento-dev-test.json` y `.log`. La activación del índice se registra de forma sanitizada en `.local/cabina-staging-activacion.json`. El campo baseCommit del runner es una referencia histórica heredada; la base real del traslado es `773e971`, acreditada antes de copiar. Consumo: N/D.

## Páginas y categorías — 04/12/2026

Se reemplazó «Ver más» por navegación Anterior/Siguiente y número de página, con un máximo de cinco artículos en pantalla. Cambiar texto o categoría vuelve a la primera página; ambas condiciones se envían juntas al servidor. Los errores permiten reintentar la misma página y se descartan respuestas anteriores. Los botones se bloquean durante la carga y en los extremos.

`GET /api/productos/categorias-disponibles` devuelve únicamente nombres de categorías con piezas comercialmente disponibles del vendedor autenticado, deduplicados sin distinguir mayúsculas o acentos. Reutiliza el inventario existente y no descarga productos al navegador. `GET /api/productos/disponibles` acepta ahora `categoria` como filtro exacto sin distinguir mayúsculas/acentos; se conservan aislamiento, validaciones y disponibilidad del servidor. Sin cambios de esquema ni documentos.

Pruebas dirigidas: 16 aprobadas de frontend (buscador y captura), tres aprobadas con MongoDB local real y cero omisiones en el wrapper de búsqueda. Build de producción aprobado con advertencias de presupuesto. No se ejecutó regresión completa. Chrome con API simulada recorrió 20 páginas de 100 piezas manteniendo cinco filas, comprobó Anterior/Siguiente, filtros combinados y ancho móvil de 320 px sin desbordamiento.

Evidencias: output/cabina-paginacion/categoria-pagina-2.png, filtro-movil.png y verificacion.json. API local de staging reiniciada, salud 200, nueva ruta sin sesión 401 y clave de sesión conservada. COMMERCE_ENABLED=true solo en mio_staging; experimentos apagados y producción sin cambios. No se crearon ni modificaron documentos de negocio para verificar la interfaz.

### Filtros compactos — 04/12/2026

Búsqueda y categoría comparten una fila con controles de 40 px, etiquetas accesibles y flechas circulares de 36 px para anterior/siguiente. El campo filtra automáticamente con el debounce existente de 300 ms: escribir «cam» no requiere un botón adicional. El aviso de categorías y su reintento son compactos. Consulta diagnóstica solo lectura de la tienda referenciada: tres categorías disponibles; no se reprodujo el fallo en la consulta de servidor.

17 pruebas dirigidas aprobadas y build aprobado; sin regresión completa. Chrome con API simulada confirmó filas alineadas, búsqueda «cam», categoría combinada, flechas accesibles y ancho 320 px sin desbordamiento. Capturas y evidencia: output/cabina-filtros-compactos/. Sin cambios en lógica comercial, autenticación ni procesos de staging para este ajuste.
