# Auditoría y propuesta — exploración pública de tiendas (04C.3)

Fecha: 13/12/2026 (Honduras). Estado histórico: propuesta presentada inicialmente. Alcance A aprobado posteriormente; B pendiente. Resultado y contratos: [TIENDAS-PUBLICAS-A.md](TIENDAS-PUBLICAS-A.md).

## Referencias y alcance observado

Rama `codex/auditoria-tiendas-publicas`, worktree independiente, base local `develop` = `origin/develop` = `30a8be9c114d56a3bb7c46e81f13cd69a99cc4aa`; no se ejecutó fetch ni se acredita vigencia remota posterior. Antigravity: `antigravity/ux-ui-04`, HEAD `68ce6dc`; ancestro común `30a8be9`. Informe leído: `D:/VANGUARDIA/MIO-UX-UI-04/docs/ux-ui-04c3-informe-codex.md`, todavía sin versionar. Su worktree contiene además cambios pendientes en catálogo público y skill local; se preservaron. Checkout inicial con trabajo ajeno preservado.

Se contrastaron rutas, controladores, servicios, repositorios, modelos, guards, interceptores, shell, consumidores, pruebas relacionadas, arquitectura y UX-BACKLOG. Auditoría estática: no acredita datos reales presentes en MongoDB, respuestas HTTP desplegadas ni consentimiento individual de vendedores. No se conectaron bases ni proveedores, no se arrancaron servicios.

## Hallazgos

1. `backend/src/expressApp.js` monta `/api/public/explorar` y `/api/public/catalogo` sin middleware global de sesión. `explorarPublicoRoutes.js` ofrece GET vendedores/eventos/buscar; `catalogoPublicoRoutes.js` ofrece GET catálogo y QR, con `Cache-Control: no-store`. No es necesario abrir rutas privadas del backend.
2. `frontend/src/app/app.routes.ts` no declara `/tiendas`; cae en `NoEncontrado` (no se comprobó un HTTP 404 del servidor). `/cliente/inicio` exige `accesoRol` y rol cliente; `/catalogo/:vendedorId` es pública. El rewrite SPA ya está declarado en `render.yaml`; debe verificarse acceso directo al implementar.
3. `explorarPublicoRepository.js` cruza perfil activo con usuario vendedor por capacidad persistente (`accountRoles.roleFilter`), estado activo, sin baja y verificación admitida; respeta herencia de roles. Servicio ejecuta vencimientos administrativos. DTO explícito evita serializar usuarios/perfiles completos; WhatsApp se oculta si `mostrarWhatsApp === false`. Las consultas de repositorio aún recuperan más campos de perfil/LIVE de los necesarios.
4. `explorarPublicoService.js` y `catalogoPublicoService.js` usan `User.nombre` como fallback de nombre comercial; eventos también. Puede ser nombre personal, sin autorización específica de publicación demostrada. Propuesta: exclusivamente `PerfilVendedor.nombrePublico`, vacío si falta; etiqueta neutral en presentación. No copiar nombres de cuenta ni TikTok. Actualizar la prueba que hoy exige el fallback en `integridad-relaciones.test.js`.
5. `PerfilVendedor` carece de portada/logo y categoría comercial; tiene foto de local dentro de modalidades de entrega. `User.tiktokProfile.avatarUrl` pertenece a identidad OAuth y no demuestra consentimiento para usarlo como portada. No reutilizar esos campos automáticamente. `Producto` sí tiene `foto` y `categoria`.
6. Disponibilidad real en `inventarioService.js` contempla pedidos, reservas, estado y referencias bloqueadas. Cada registro representa una pieza. `catalogoPublicoService.js` aplica además `catalogPolicy.current/visible`, catálogo oculto/progresivo y agotados. Contar `estado: activo` o todos los productos del vendedor sería incorrecto y podría revelar stock oculto. No duplicar esas reglas ni invocar todo el catálogo N veces desde el directorio.
7. Inconsistencias para cerrar antes de ampliar difusión: catálogo solo rechaza vendedor inválido si existe (`if (vendedor && ...)`); con perfil/productos/LIVE huérfanos puede continuar. Perfil inactivo se convierte en perfil ausente, sin impedir necesariamente productos. Eventos públicos filtran usuario visible, pero no exigen pertenencia al conjunto de perfiles activos. Acordar política coherente: perfil explícitamente inactivo o cuenta ausente/inadmisible no se descubre ni se sirve; eventos del directorio requieren tienda elegible. Mantener compatibilidad del enlace directo de cuentas activas sin perfil mediante DTO vacío, si esa conducta se aprueba; nunca publicar nombre personal.
8. Enlaces comerciales existentes solo se recortan como texto al guardar; no hay validación de protocolo/destino en ese servicio. La vitrina proyecta modalidades incluso desactivadas. No ampliar esos datos en el directorio; endurecer salida de URLs públicas y evitar datos de modalidades desactivadas en catálogo. No afirmar que el DTO actual ya resuelve todos los riesgos de privacidad.
9. Exploración no tiene paginación, límite de texto/resultados ni rate limiter propio. El regex se escapa correctamente; las búsquedas son subcadenas insensibles a mayúsculas, no justifican por sí solas un índice textual. Definir límites de consumo antes de difusión general; la dependencia express-rate-limit ya existe.
10. `App.ngOnInit` consulta siempre `AccountPolicyService.load`. Su catch devuelve false, pero antes `networkStateInterceptor` llama `pwa.sinConexion()` ante status 0/504; `app.html` sustituye globalmente el contenido. Tratar esa petición opcional mediante contexto HTTP específico, manteniendo enabled=false y el bloqueo de red para operaciones comerciales. Un 503 ordinario no activa esa rama; el timeout RxJS de 5 s tampoco es por sí mismo status 0.
11. Guards privados y API comercial conservan sesión vigente, rol activo y propiedad. Solicitudes, deseos, carrito, comprobantes, pedidos y perfil vendedor no se convierten en públicos. Catálogo ya pide login al solicitar/guardar/consultar compras. `live/transport.js` autentica vendedor y revalida propiedad para salas cabina; no se necesita Socket.IO público para `/tiendas`.

## Arquitectura recomendada y alcance para aprobar

**A — habilitación pública y privacidad (recomendado primero).** Añadir página pública independiente `pages/tiendas`, lazy route `/tiendas` sin guard de rol; consumir los tres endpoints públicos existentes y enlazar a `/catalogo/:vendedorId`. Conservar `/cliente/inicio`, sus guards, inicio tras login y espacio privado. Reutilizar `ExplorarPublicoService` y tipos DTO; no duplicar autenticación, inventario ni crear nuevas capas de negocio. No montar directamente el componente privado con logout/usuario. Compartir presentación de exploración solo mediante extracción acordada con Antigravity.

Cambiar enlaces públicos de navegación, footer, ayuda y bienvenida a `/tiendas`; revisar contenido-ayuda, guía y enlaces privados según su intención. No reemplazar masivamente `/cliente/inicio`: auth.service y acceso-cuenta siguen apuntando al espacio autenticado. `/tiendas` usa shell público incluso con sesión; revisar título, canonical y robots en `SeoService`. Resolver consulta opcional de política sin ampliar excepciones de red por prefijo de URL. Incluir cierres de privacidad de hallazgos 4, 7 y 8 y pruebas de no exposición.

Mantener respuestas actuales `VendedorPublico[]`, `EventoPublico[]`, `{ vendedores, eventos }`; tipar servicio Angular hoy basado en any. DTO del directorio: vendedorId, nombrePublico comercial, descripción y enlaces comerciales autorizados; WhatsApp conserva preferencia. Sin correo, teléfono de User, nombre personal, dirección privada, roles, restricciones administrativas, identidad OAuth, sesiones, evidencia, IDs internos de reserva/pedido o comprobantes. Selecciones de repositorio por lista permitida y proyección final explícita. Las preferencias se aplican en servidor.

Para límites: proponer texto máximo 120 caracteres y 400 al excederlo, rate limiter específico configurable reutilizando dependencia instalada, no-store para exploración. Paginación completa requiere acuerdo de contrato: no truncar arrays silenciosamente ni cambiar su envoltorio en A. Antes de difusión general, acordar contrato paginado y presupuesto de resultados con Antigravity; no se da por resuelto el riesgo de listados ilimitados.

**B — enriquecimiento derivado, aprobación separada.** Agregar a cada tienda en vendedores y buscar: `portadaUrl: string | null`, `categorias: string[]`, `piezasDisponibles: number | null`. Portada derivada únicamente de foto válida de pieza visible y disponible, seleccionada determinísticamente; representa una pieza, no logo oficial. Categorías únicas de piezas públicas disponibles; nunca inventar categoría principal de tienda. Conteo exacto de piezas visibles disponibles, no unidades totales ni ventas. Cero significa consulta válida sin disponibles; null significa dato no calculado/no disponible, nunca cero artificial ante fallo.

Reutilizar y ampliar dentro de servicios existentes la selección pública de piezas de catálogo y disponibilidad; una consulta en lote para vendedores de una página, sin N+1 ni acceso a documentos privados en el DTO. Aplicar misma política de visibilidad incluso cuando catálogo está oculto. No introducir caché de contadores ni guardar derivados en modelo. Si no puede resolverse en lote de forma segura, posponer B; no parchear conteos aproximados. Directorio paginado antes de calcular resúmenes masivos. Añadir el mismo resumen al catálogo solo si un consumidor lo necesita y se acuerda contrato.

**C — identidad comercial propia, opcional futura.** Portada/logo elegido por vendedor y categoría comercial única requieren campos nuevos explícitos en PerfilVendedor, validación y permiso en PUT /me, DTO de lectura/escritura y editor de Antigravity. Campos opcionales con null para históricos, sin backfill desde User/OAuth. Definir consentimiento de publicación, origen HTTPS permitido y gestión de imagen; no reutilizar Storage privado de comprobantes ni activar proveedor nuevo. Fuera del alcance recomendado A/B.

## Modelos, índices y contratos

| Dato/cambio | Modelo | Índice | Contrato |
|---|---|---|---|
| /tiendas y enlaces | Ninguno | Ninguno | Ruta pública y tipos existentes |
| Retirar fallback personal, URLs/privacidad | Ninguno | Ninguno | Cambia semántica de nombre vacío/URLs inválidas; actualizar consumidores y pruebas |
| Portada derivada | Ninguno | Ninguno obligatorio | Nuevo portadaUrl nullable en vendedores/buscar |
| Categorías derivadas | Producto.categoria existente | Ninguno obligatorio; no habilitar filtro implícito | Nuevo categorias array, distinto de categoría comercial |
| Conteo público | Ninguno; derivado | Candidato Producto(vendedorId,estado,createdAt,_id), validar plan real | Nuevo piezasDisponibles nullable; definición exacta documentada |
| Categoría/portada propias | Nuevos opcionales en PerfilVendedor | Sin índice para imagen; categoría solo si se aprueba filtro | PUT/GET perfil privado y DTO públicos |
| Paginación futura | Ninguno inicialmente | Evaluar PerfilVendedor(activo,_id) y plan de lookup | Contrato paginado acordado; no romper arrays existentes |

Ya existen índice único PerfilVendedor.vendedorId, Producto(vendedorId,codigo), Producto(vendedorId,registroOperacion), Pedido(vendedorId,productoId,canceladoEn) y varios índices de solicitudes. Para conteo en lote, evaluar SolicitudApartado(vendedorId,productoId,estado) con explain en entorno aislado. Ningún índice nuevo ni migración queda autorizado por esta auditoría; no agregar índices redundantes por intuición.

## Coordinación con antigravity/ux-ui-04

Comparación develop..Antigravity: backend, app.routes.ts y explorar-publico.service.ts sin diferencias; sí cambian app.ts/html/spec, bienvenida, ayuda e inicio-cliente.ts/html/css/spec. Los cambios locales de catálogo añaden otra zona compartida. No fusionar ni cherry-pick de la rama completa.

Reparto propuesto: Codex define rutas/guards, tipos, interceptores, backend y pruebas funcionales; Antigravity implementa HTML/CSS, presentación de página pública y enlaces visuales. Acordar antes de edición compartida app.ts/html/spec, inicio-cliente y catálogo. Publicar primero contrato aprobado y casos de aceptación; aplicar luego cambios acotados por propietario y verificar ambos consumidores. Este documento es el artefacto de coordinación; no acredita conversación ni aceptación de Antigravity, y no se escribió en su rama. La integración futura requiere autorización independiente.

## Verificación necesaria tras aprobación

- Visitante abre directamente /tiendas, busca, abre catálogo y QR sin sesión; cliente/vendedor/admin pueden consultar ruta pública. /cliente/inicio conserva rechazo anónimo y de roles incorrectos.
- Pruebas HTTP sin token de los endpoints; no confundir prueba de servicio con prueba de middleware. Cuenta inactiva, baja, pendiente, suspendida/banneada, perfil inactivo y datos huérfanos no eluden política; cubrir herencia de roles y restricción vencida.
- Aserciones de DTO exacto y ausencia de datos privados, fallback personal, WhatsApp oculto, URLs no seguras, modalidades desactivadas y cabina/evidencia.
- Si B: piezas inactivas, reservadas, vendidas, asignadas y ocultas/progresivas no inflan conteo, portada ni categorías; agotados y cero/null coherentes con catálogo. Cubrir cambios concurrentes: resumen orientativo, servidor revalida al reservar.
- Política de roles con 0/504 no bloquea página pública; operaciones comerciales conservan manejo de red. Ninguna petición privada automática para visitante ni acceso a salas cabina.
- Dirigidas backend/Angular con filtros confirmados y wrappers Mongo aislados; luego dev:test y dev:smoke:vitrina. Revisar tests existentes integridad-relaciones, ajustes-consistencia, admin-account, vitrina-mongo y vitrina-deseos-mongo, y pruebas de rutas/SEO/interceptores. No se ejecutaron en esta auditoría documental.

## Evidencia y cierre de auditoría

Graphify AST local: 375 archivos de código, 3036 nodos, 7673 aristas; documentos y privados excluidos por .graphifyignore. Raíz registrada verificada y manifiesto con entradas de los tres servicios principales; SHA-256 calculados sobre fuentes. Consultas expressApp y obtenerCatalogo (ID desambiguado) contrastadas con código; query con presupuesto 1200 truncó resultados, por lo que no demuestra cobertura completa. El grafo indica llamadas a expiración, política LIVE y formateadores de catálogo; decisiones sustentadas en fuentes leídas. Sin extracción semántica/LLM; índice ignorado. Reflect sin memorias previas.

Se creó únicamente esta propuesta y se actualizó PROJECT-STATUS.md. Sin cambios de código, dependencias, fixtures, configuración privada, commits, merge, push ni despliegue. Aprobación pendiente: A; decidir si B se incluye junto con paginación acordada o se deja para incremento posterior. C se propone fuera. Consumo entrada/salida/cache, archivos abiertos y tiempo de localización: N/D.
