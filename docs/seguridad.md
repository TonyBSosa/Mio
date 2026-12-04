# Módulo 8 — Seguridad aplicable a MIO

Revisión: 4 de diciembre de 2026 (America/Tegucigalpa).
Base HEAD: `773e9715c709a26117ddaa7e38a6a9b7c2059d0d`.
Worktree: `mio-saneamiento/MIO`, rama `codex/cabina-captura-saneamiento`.
La revisión incluye código local con modificaciones previas sin confirmar. No acredita su publicación.

## Alcance acordado

Se usan las capturas del curso como referencia de evaluación, no como órdenes de despliegue o ampliación del producto. MIO organiza tiendas, compradores, piezas únicas, reservas, pedidos y comprobantes; no ejecuta pagos bancarios.

El titular excluyó expresamente la pantalla administrativa de auditoría de esta entrega. Se conservan las bitácoras internas existentes. Es una excepción de alcance del proyecto: la consigna académica sí pide una pantalla de consulta, por lo que no se declara cumplida esa parte. La utilidad de la trazabilidad no depende de que el producto sea empresarial.

No se crean tablas, roles, commits ni funciones artificiales para alcanzar cuotas académicas. No se habilitan comercio, multirrol, OAuth, proveedores reales ni producción para demostrar requisitos.

## Revisión de las cinco amenazas

| Amenaza | Qué se revisó y encontró | Corrección en esta revisión / pendiente |
|---|---|---|
| Control de acceso roto | `authMiddleware` valida JWT, sesión vigente y rol activo; `roleMiddleware` restringe acciones. `comprobanteService.filtroPropio` filtra por comprador verificado o vendedor titular. `productoRepository.buscarPorIdYVendedor` incorpora `vendedorId`. | No se modificó lógica. Pendiente acreditar el recorrido integral entre compradores distintos en el entorno aislado; revisar código no sustituye esa prueba. |
| Inyección | La búsqueda usa Mongoose y filtros estructurados, con `q`, `categoria` y `pagina` validados. `patronBusqueda` escapa caracteres de expresiones regulares. La búsqueda acotada de `eval`, `$where`, `$function`, `innerHTML` y `bypassSecurityTrust` en backend/src y frontend/src/app no produjo coincidencias. | No aplica agregar consultas SQL: el equivalente pertinente es evitar operadores/documentos de consulta arbitrarios desde el cliente. No se afirma una auditoría exhaustiva de todas las entradas. |
| Datos sensibles expuestos | Comprobantes recodificados, claves internas, bucket privado comprobado antes de operar, DTO sin clave privada y enlaces firmados de 60 segundos. En las rutas examinadas de configuración rastreada solo aparecieron `.env.example` y `backend/.env.example`. | No se leyeron secretos ni se realizó un escaneo histórico completo. No se certifica ausencia de secretos en todo el historial ni se rotaron credenciales. HTTPS público y configuración efectiva siguen sin comprobarse aquí. |
| Configuración insegura | `expressApp.js` usa lista explícita de orígenes CORS y errores generales sin stack. Hay CSP en rutas puntuales y cabeceras específicas en OAuth; no se encontró una política global de cabeceras en Express. | Pendiente configurar y probar cabeceras para API y alojamiento Angular. No se acredita el requisito académico de dos cabeceras públicas por tenerlas en una ruta aislada. |
| Componentes vulnerables | `npm audit --package-lock-only --json`: backend, 3 hallazgos (2 moderados, 1 alto, 0 críticos); frontend, 46 (2 bajos, 16 moderados, 24 altos, 4 críticos). | El requisito de cero vulnerabilidades críticas no está cumplido. Pendiente clasificar paquetes/cadenas, exposición y solución compatible. No se ejecutó `audit fix`, no se instalaron ni actualizaron dependencias. |

Los conteos corresponden al registro consultado y a los lockfiles locales en esta revisión; no prueban explotación ni clasifican por sí solos el riesgo del despliegue. La identificación detallada de paquetes no quedó completada tras la interrupción de la consulta posterior.

## Entradas y controles pertinentes

| Entrada | Control o evidencia | Límite de la revisión |
|---|---|---|
| Sesión y rutas privadas | `backend/src/middlewares/authMiddleware.js`, `roleMiddleware.js` | Inspección de código; no se ejecutó autenticación contra proveedores reales. |
| Identificadores de reservas/comprobantes | `backend/src/services/comprobanteService.js`: ID hexadecimal de 24 caracteres y filtro de propiedad | Pendiente recorrido integral autorizado. |
| Búsqueda y filtros de inventario | `backend/src/services/productoService.js`: `buscarDisponibles`, campos `q`, `categoria`, `pagina`; página entera entre 1 y 100000; texto hasta 100 caracteres | Evidencia local de cabina en curso; no se declara publicada. |
| Archivo de comprobante | `backend/src/routes/comprobanteRoutes.js`, `validarComprobante.js` | JPG, PNG o WebP, máximo 5242880 bytes; firma y decodificación real. |
| Integración de Storage | `backend/src/services/comprobanteStorage.js` | Bucket privado y firma temporal verificados con proveedor simulado en esta revisión. |
| Formularios de artículos | `backend/src/services/productoService.js` | Valida nombre, código, precio, estados y campos de inventario; no certifica todos los formularios de la aplicación. |
| Eventos externos | Contratos e identidad conservados con sus guardas | No se activa captura externa ni se toma un username como prueba de titularidad. |

## Evidencias para declarar en la entrega

### Búsqueda con filtros

- Pantalla local: `/live-activo`; implementación: `frontend/src/app/pages/live-activo/live-activo.ts` y buscador compartido en `frontend/src/app/shared/buscador-articulos/`.
- API: `GET /api/productos/disponibles`, restringida por las guardas de `productoRoutes.js`.
- Negocio: `backend/src/services/productoService.js`, función `buscarDisponibles`.
- Consulta: `backend/src/repositories/productoRepository.js`, función `buscarDisponibles`; reutiliza disponibilidad comercial por vendedor, filtra código/nombre/categoría y usa `$skip` y `$limit`.
- Respuesta: cinco artículos por página y `hayMas`; no se usa un filtro de menú como evidencia.

### Carga privada de comprobantes

Pantalla: `/catalogo/:vendedorId`, acción «Consultar mis compras», componente `compras-tienda.html` y `frontend/src/app/shared/comprobantes-reserva/`. Revisión del vendedor: `/pedidos`. Son rutas relativas de la aplicación, no URLs públicas verificadas.

1. Permiso: `verificarCarga` y `filtroPropio` verifican comprador, reserva, estado y plazo antes de procesar el archivo; se revalida durante la operación.
2. Tipo/tamaño: Multer limita tamaño; `validarComprobante.js` verifica firma, MIME y decodificación con Sharp, limita píxeles y rechaza contenido inválido. Condición literal: `archivo.size > 5242880 || archivo.buffer.length > 5242880`.
3. Nombre propio: `comprobanteService.js` genera la clave con IDs internos y extensión `.webp`, sin conservar el nombre original.
4. Privacidad: `comprobanteStorage.js` rechaza el bucket si `data.public !== false`.
5. Acceso temporal: `createSignedUrl(clave, 60)` después de verificar el acceso del solicitante en el servicio.

Comprobante significa evidencia presentada para revisión; no acredita por sí solo identidad ni un pago ejecutado por MIO. La disponibilidad depende de la política comercial y configuración autorizada de cada entorno.

### Datos personales y trazabilidad

- Política existente: `/politica-de-privacidad`; archivo `frontend/src/app/pages/legal/politica-de-privacidad.html`.
- Sigue identificada como borrador; responsable y contacto están pendientes. También requiere reconciliar la descripción de OAuth con las capacidades del código y las habilitadas en cada entorno. No se declara publicación definitiva ni conformidad legal.
- Los datos de cuenta, contacto y entrega se justifican por los flujos comerciales. No se eliminan campos ni registros por inferencia; queda pendiente una revisión campo por campo de necesidad y retención.
- Colecciones reales de trazabilidad: `auditorias_comerciales` y `auditorias_identidad`, declaradas en `backend/src/models/auditoriaComercial.js` y `auditoriaIdentidad.js`.
- Registro comercial: `Audit.create` en `carritoService.js` y `solicitudOrigenService.js`; otros eventos se registran desde `solicitudApartadoService.js`. Identidad: función `audit` de `externalIdentityService.js`.
- Los modelos guardan acción, entidad, actor y fecha según el tipo de evento; esto no acredita cobertura completa de todos los cambios sobre dinero y datos sensibles ni inmutabilidad frente al operador de la base.
- Pantalla administrativa: excluida por decisión del titular; no se inventa una URL ni se presenta `/admin/usuarios` como consulta de auditoría.

## Verificación realizada y pendiente

Ejecutado desde backend: `node --test test/comprobante-imagen-storage.test.js`: 2 aprobadas, 0 fallos, 0 omitidas. Imágenes sintéticas y fetch simulado; sin acceso real a Supabase o MongoDB.

Se revisaron código, rutas, workflow `.github/workflows/pruebas.yml`, token ya presente en README y archivos de configuración rastreados por nombre. El workflow define pruebas backend/Angular y compilación, pero no se consultó un resultado remoto nuevo. No se arrancaron servicios, no se repitió regresión completa y no se validaron cinco flujos en producción.

No había índice Graphify en el worktree. Se utilizó `rg` y verificación directa; no se generó un índice ni se usó extracción semántica.

Antes de presentar como entrega completa: resolver críticos del frontend, cabeceras y contenido pendiente de privacidad; validar los flujos aplicables en el entorno autorizado; comprobar token publicado en la app, dominio HTTPS y rutas privadas. El titular autorizó después el commit, push y la etiqueta/release documental `semana-8`; esa autorización no incluye merge ni despliegue. Las referencias a búsqueda/cabina en cambios locales no confirmados no acreditan que su código forme parte de la etiqueta.

Consumo: tokens entrada/salida/cache N/D; llamadas y archivos abiertos N/D; tiempo de localización N/D.
