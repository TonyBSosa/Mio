# Tiendas públicas — alcance A y contrato de integración

Fecha: 13/12/2026 (Honduras). Aprobación del responsable: alcance A; B independiente, pendiente. Implementación: commit 9649d9c en codex/auditoria-tiendas-publicas, desde develop 30a8be9. Auditoría previa: 3f5924b y [propuesta](AUDITORIA-TIENDAS-PUBLICAS-04C3.md).

## Comportamiento entregado

/tiendas es una ruta Angular pública, lazy, accesible directamente por visitante, comprador y vendedor. Usa únicamente los tres endpoints existentes de exploración y enlaza a /catalogo/:vendedorId. /cliente/inicio conserva accesoRol y rol cliente; los destinos tras login por rol no cambian. Los enlaces públicos de header, menú móvil, footer y ayuda apuntan a /tiendas; los accesos privados de workspace conservan /cliente/inicio. SEO incorpora canonical y robots públicos para /tiendas, sin query ni fragmento.

Tiendas es un componente independiente sin AuthService, datos de usuario, logout ni consultas comerciales. Reutiliza por referencia el HTML/CSS de inicio-cliente, sin copiarlos ni rediseñarlos. Sus propiedades y métodos soportan también el template de UX/UI 04C.3 de Antigravity. La búsqueda cancela peticiones anteriores; el estado de carga espera tiendas y eventos. Mantiene mensajes de error, resultados reales y límite de 120 caracteres.

La consulta opcional de role-policy usa HttpContext CONSULTA_OPCIONAL. Si falla con 0/504, falla cerrada con enabled=false sin activar la pantalla global de desconexión. Las operaciones comerciales siguen pasando por el tratamiento de red normal. Una sesión vencida se limpia sin expulsar al visitante de /tiendas.

## Contratos públicos y privacidad

Se conservan rutas y envoltorios existentes, sin campos del alcance B:

- GET /api/public/explorar/vendedores devuelve VendedorPublico[]. Campos: vendedorId, nombrePublico, descripcion, facebook, instagram, tiktok, whatsapp, enlaceLive.
- GET /api/public/explorar/eventos devuelve EventoPublico[]. Campos: _id, vendedorId, nombrePublico, nombre, descripcion, fecha, estado (activo/programado).
- GET /api/public/explorar/buscar?texto=... devuelve { vendedores, eventos }. Texto ausente/vacío devuelve arrays vacíos; valores no string, repetidos o de más de 120 caracteres devuelven 400. Regex escapado. Las tres rutas responden no-store; límite común 120 consultas/minuto/IP, 429 JSON al excederlo, mediante dependencia ya instalada. Se conserva trust proxy configurado; no ampliar confianza para evitar límites.
- GET /api/public/catalogo/:vendedorId y /qr mantienen contratos y no-store. Cuenta inexistente, inactiva, dada de baja, sin capacidad vendedor o pendiente de verificación nueva: 404. Perfil explícitamente activo=false: 404, incluso con inventario/LIVE huérfanos. Cuenta activa sin perfil conserva enlace directo con perfil público vacío; no aparece en el directorio. No se añade un nuevo modo privado ni flags/modelos.

Directorio y eventos exigen usuario vendedor elegible y perfil activo. Se respetan capacidades persistentes y herencia histórica con accountRoles, no el modo activo de sesión del visitante. Los vencimientos de suspensión conservan el servicio administrativo existente; las pruebas ADM previas verifican restauración y auditoría.

nombrePublico proviene exclusivamente del perfil comercial. Si falta, es cadena vacía: Antigravity debe usar su etiqueta neutral existente. No utilizar User.nombre, avatar/displayName de OAuth o teléfono de cuenta como fallback. Los repositorios de exploración seleccionan campos permitidos; la salida se construye explícitamente, nunca serializa User, PerfilVendedor o Live completos.

La proyección compartida formatearPerfilPublico vive en perfilVendedorService, reutilizada por exploración y catálogo. mostrarWhatsApp=false devuelve whatsapp vacío; solo publica el teléfono comercial configurado con caracteres de número/formato admitidos. mostrarPrecios=false continúa suprimiendo precios en catálogo y destacado LIVE. No se publican correo, teléfono de User, roles, restricciones administrativas, sesiones, evidencias, IDs de pedidos/reservas, identidades de emisores, roomId ni cabina.

Las modalidades desactivadas conservan su estructura con valores vacíos por defecto, sin domicilio, referencia, foto ni notas guardadas. Las activas conservan los campos comerciales que el vendedor publica en su vitrina; no se amplían al directorio. Las URLs de perfil, modalidades e imágenes públicas se proyectan únicamente como HTTPS sin credenciales, controles ni barra inversa; se rechazan IPs literales, nombres sin dominio y sufijos localhost/local/internal. URL inválida devuelve cadena vacía; no se reescriben datos persistidos. No se descargan imágenes ni se acredita que un dominio permitido sea confiable; esta validación no consulta DNS ni constituye verificación de propiedad del recurso.

Inventario y política LIVE existentes siguen siendo autoridad: productos ocultos no se publican, tampoco su ID, aun con token comprador/vendedor; oculto devuelve productos=[] y destacado=null. No se introducen contadores, categorías comerciales, portada, recomendaciones, nuevos índices o migraciones.

## Autenticación y retorno

Deseos, solicitudes, carrito, comprobantes, pedidos y edición de perfil conservan middleware de sesión/rol/verificación y servicios de propiedad. La ruta pública no otorga privilegios. Un visitante que inicia una operación vuelve a login con volver; se admite exclusivamente /catalogo/<ObjectId>, opcionalmente con UN parámetro producto=<ObjectId>, deseo=<ObjectId> o compras=1. Sin URLs externas, doble slash, rutas administrativas, codificación para evadir lista permitida, fragmentos, saltos de línea ni parámetros extra.

Login local y TikTok aplican la lista permitida; OAuth la revalida en servidor. Solo rol cliente continúa al contexto de compra; otros roles conservan su destino propio. El retorno no ejecuta cobros, confirma pedidos ni acredita disponibilidad: la API revalida al actuar. Se conserva el comportamiento previo de reapertura de producto/compras; volver con deseo conserva la URL sin guardar automáticamente el artículo. No se habilitó OAuth ni ningún proveedor.

## Reparto con Antigravity UX/UI 04C.4

Rama visual observada: antigravity/ux-ui-04, HEAD 68ce6dc. Se leyeron DESIGN.md y la skill local mio-design-system, sin copiarlos ni cambiar sus archivos. Su catálogo HTML/CSS y skill tenían cambios pendientes: quedaron intactos. Este documento es el contrato de entrega, no una aceptación conjunta ya recibida.

| Responsable | Archivos / integración |
|---|---|
| Codex | pages/tiendas/tiendas.ts y spec; app.routes.ts; explorar-publico.service.ts y DTO; account-policy/network-state; retorno-publico, login.ts y tiktok-login.service.ts; auth.service.ts; SEO; backend y pruebas |
| Antigravity | Presentación de pages/cliente/inicio-cliente/inicio-cliente.ts/html/css/spec: integrar su conjunto completo, manteniendo compatibilidad de bindings con Tiendas. Codex no cambió estos archivos |
| Compartidos, resolución puntual | app.html: tres enlaces públicos /tiendas; ayuda.html: enlace público /tiendas. Aplicar esos destinos sobre la versión visual de Antigravity, conservar sus clases/textos/estructura. app.ts no se modificó |
| Catálogo 04C.4 | Ningún cambio al catalogo-publico.ts/html/css en Codex; solo se amplió vitrina-publica.spec.ts. Integrar ese test sin reemplazar presentación ni lógica de la rama visual |
| Ayuda y guía | contenido-ayuda.ts y guia-bienvenida.service.ts: solo destino del primer acceso de exploración. Otros destinos privados se conservan |

Se ensayó temporalmente en el worktree propio el conjunto TS/HTML/CSS de exploración de Antigravity: 8 pruebas de Tiendas aprobadas. Los archivos propios se restauraron exactamente. El primer ensayo con solo HTML/CSS falló por bindings del componente privado ausentes en develop; confirma que debe integrarse también su TypeScript. No hubo merge, cherry-pick ni escritura en la rama de Antigravity. No se importaron sus estilos globales, por lo que el ensayo valida contrato/compilación funcional, no aprobación visual ni responsive de 04C.4.

## Validación y límites de entrega

dev:test final sobre 9649d9c: 174 unitarias backend, 89 de wrappers Mongo, 167 internas de reservas y 28 de credenciales, todas aprobadas sin omisiones. Angular: 268 aprobadas en 38 archivos; build aprobado con 11 avisos de presupuesto CSS.

La evidencia final se registra en [tests-tiendas-publicas-A.json](integracion/tests-tiendas-publicas-A.json). Incluye dev:test sobre el commit funcional, resultado dirigido de Mongo y compatibilidad con Antigravity. Los logs completos permanecen en .local, ignorados; los informes históricos sobrescritos por runners se restauran y la evidencia de este alcance se guarda aparte.

Pruebas cubren rutas reales mediante RouterTestingHarness, sesión vencida, rechazo de roles, retorno seguro, acceso HTTP sin token/con comprador/con vendedor, tienda inactiva/privada/huérfana/pendiente/baja, multirrol persistente, catálogo y QR directos, productos ocultos LIVE, DTO exacto/no exposición y rechazo de operaciones protegidas. Se reutilizó reservas-aisladas.test.js, agregando únicamente el selector explícito tiendas-publicas para ejecutar vitrina-mongo.test.js con su replica desechable. Los subprocesos reciben childEnv limpio, sin credenciales de proveedores.

Smoke de supervisor: dev:start rechazado antes de crear runtime propio porque los puertos compartidos 3007/3008/4207/27207 pertenecen a otra instancia. No se detuvo ni se usó esa instancia. El responsable indicó dejar dev:smoke:vitrina pendiente para la integración conjunta; las 13 pruebas de vitrina en Mongo/HTTP desechables NO se presentan como sustituto de ese smoke. La marca simulada creada para el intento se apagó; ningún servicio propio quedó activo. Sin bases/proveedores externos ni producción.

Paginación y límite de resultados continúan pendientes de acuerdo de contrato; no se truncaron arrays ni se incluyó descubrimiento B. Antes de difusión general, resolver ese presupuesto de consultas y revisar integración con Antigravity. Sin comprobación de despliegue real, sin nuevas capturas visuales ni certificación responsive. Consumo entrada/salida/cache, archivos abiertos y tiempo de localización: N/D. Graphify final: 3065 nodos/7768 aristas, raíz y hashes MD5 del manifiesto iguales a las fuentes principales; consultas contrastadas con código, índice local ignorado; no se agregaron dependencias.

Siguiente paso: integración conjunta revisable y smoke exclusivo cuando se liberen puertos. No merge a develop, push ni despliegue autorizados en esta entrega. B continúa pendiente de aprobación independiente.
