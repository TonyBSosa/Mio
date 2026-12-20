# Integración UX/UI 04 Public — entrega para revisión conjunta

Fecha: 13/12/2026, Honduras. Rama: **integration/ux-ui-04-public**. Candidato funcional final: **8c07a7d**. El commit documental de entrega se obtiene con git log -1, evitando autorreferencia.

## Base y trazabilidad

Base develop y origin/develop: 30a8be9c114d56a3bb7c46e81f13cd69a99cc4aa, confirmada mediante git fetch origin develop. Se leyeron [AGENTS.md](../AGENTS.md), [DESIGN.md](../DESIGN.md), [mio-design-system](../.agents/skills/mio-design-system/SKILL.md), [auditoría 04C.3](AUDITORIA-TIENDAS-PUBLICAS-04C3.md), [alcance A](TIENDAS-PUBLICAS-A.md), el informe versionado de Antigravity y su cierre aportado por el responsable.

Las ramas originales siguen intactas: antigravity/ux-ui-04 = 2a34a9929f2df8b50402703e7222550b49209f99; codex/auditoria-tiendas-publicas = 274851bf26a966a431b5774851121ce549f58954. Se trasladaron exclusivamente sus commits descendientes de la base, mediante cherry-pick -x auditado; no se fusionaron ramas antiguas ni se modificó develop.

| Origen | Commit en integración |
|---|---|
| 9a04154 — Comercio Visual | 3e78921 |
| 3b5fce3 — Bienvenida y Ayuda | da558e2 |
| e6a4c31 — Autenticación visual | b2e445d |
| 68ce6dc — Exploración 04C.3 | bfc1da2 |
| 2a34a99 — Vitrinas 04C.4 | 54ff347 |
| 3f5924b — Auditoría A | 7e3c882 |
| 9649d9c — Implementación A | 1d7a4fa |
| 274851b — Cierre A | 4e4a654 |
| Correcciones y QA local | 83c856f |
| Landmark principal único | 8c07a7d |

## Conflictos y decisiones

- **ayuda.html:** único conflicto textual. Se conservaron íntegramente estructura, textos y clases de 04C.1; el enlace comercial cambia a /tiendas.
- **app.html:** combinación automática revisada manualmente. Sobre la cabecera, menú móvil y footer de Antigravity se aplicaron exactamente los tres destinos públicos /tiendas. El acceso privado del comprador conserva /cliente/inicio.
- **Exploración compartida:** Tiendas mantiene la lógica pública de Codex, DTO tipados, cancelación de consultas anteriores y ausencia de AuthService/consultas privadas. Reutiliza por referencia el HTML/CSS 04C.3 de inicio-cliente; no se duplicaron templates ni hojas de estilo. /cliente/inicio conserva accesoRol y rol cliente.
- **Semántica:** el shell ya contiene main; el template compartido de Antigravity añadía otro main anidado. Se sustituyó únicamente el contenedor interior por section, conservando clase, aria-labelledby, contenido y estilos. Una prueba del App real exige un único landmark principal.
- **SEO:** catálogo y login reciben títulos propios, evitando heredar Tiendas al navegar desde el directorio. Las rutas privadas siguen noindex y sin canonical. Algunas pantallas privadas conservan títulos genéricos heredados: no se amplió el alcance para retitular todo el workspace.
- **Accesibilidad táctil:** se encontró Cancelar de solicitudes a 36 px dentro de Mis compras. Se extendió a los botones pequeños del componente el mínimo aprobado de 44 px y al envoltorio de selección 44×44. Sin alterar colores, tipografías o reglas comerciales.

Se comprobó igualdad de contenido normalizando saltos de línea con 2a34a99 para catalogo-publico.html/css, inicio-cliente.css, styles.css, DESIGN.md y la skill. Permanecen Comercio Visual, Newsreader, DM Sans e IBM Plex Mono. La comparación visual se realizó contra un build del frontend aprobado, exportado con git archive a .local y compilado con las mismas dependencias existentes; el worktree original no se usó para compilar ni se alteró.

## Pruebas y seguridad

[Regresión completa final](integracion/ux-ui-04-public/regresion.json), ejecutada con npm run dev:test sobre 8c07a7d:

| Grupo | Aprobadas | Fallos / omitidas |
|---|---:|---:|
| Backend unitario | 174 | 0 / 0 |
| Wrappers Mongo y subpruebas externas | 89 | 0 / 0 |
| Runner interno de reservas | 167 | 0 / 0 |
| Credenciales, recuperación y verificación Mongo | 28 | 0 / 0 |
| Angular completo | 272 | 0 / 0 |
| Build de producción | Aprobado | 11 avisos CSS |

Los conteos del wrapper y del runner anidado se presentan separados, tal como los registra el ejecutor. Las pruebas dirigidas previas incluyeron shell, exploración, inicio privado, compras y vitrina (53); después de las correcciones se repitieron los consumidores afectados, incluida la prueba de landmark real (12). La regresión completa final incluye todos ellos.

La seguridad se verificó mediante las suites de autenticación, permisos, guardas DEV, roles/sesiones, privacidad pública, reservas, comprobantes, pedidos y aislamiento de compradores/vendedores. Cobertura relevante: cuenta inactiva, perfil privado/inactivo, baja, verificación pendiente, huérfanos, capacidad multirrol persistente; precios/WhatsApp ocultos; modalidades desactivadas; URL insegura; ausencia de User.nombre, correo, teléfono de cuenta, roles, restricciones, evidencias y cabina en DTO públicos; producto oculto en LIVE; acceso HTTP anónimo a operaciones privadas; acceso cruzado; manipulación de precio e idempotencia.

No se instalaron ni actualizaron dependencias. Se reutilizaron node_modules existentes solo después de comprobar lockfiles iguales. Mongo de regresión fue desechable; DEV conserva su propia raíz, perfil, dbpath y metadata. No se conectaron Atlas, Supabase/Brevo reales, OAuth real ni Webcast. La asociación de emisor del smoke es una fixture privada declarada; no prueba titularidad TikTok ni operación comercial externa.

## Smoke pendiente — completado

[Smoke general: 8/8](integracion/ux-ui-04-public/smoke-general.json). [Smoke de vitrina final: 13/13](integracion/ux-ui-04-public/smoke-vitrina.json). Ambos sin fallos. El segundo se repitió al cierre del candidato final.

El navegador real comprobó:

1. Visita sin sesión a /bienvenida, enlace público hacia /tiendas, listado real del fixture y entrada a una vitrina pública.
2. Consulta de productos/disponibilidad sin token; solicitud de una pieza disponible redirige al login con volver al producto concreto.
3. Login buyerA, retorno interno al mismo catálogo/producto y reapertura del modal. Confirmar sin teléfono crea una **solicitud pendiente**; la interfaz informa que aún no bloquea inventario. No se convirtió automáticamente en reserva aceptada ni pago.
4. Mis compras muestra esa solicitud; favoritos cambia su estado accesible y persiste al recargar. Mi bolsa muestra 1 y mantiene la pieza disponible: selección de visita, sin reserva automática; se conserva su comportamiento de reinicio al cambiar de sesión.
5. Retorno seguro con compras=1 reabre Mis compras después del login. Las listas permitidas de retorno, incluidos parámetros externos/extra/fragmentos, tienen pruebas adversariales frontend y backend.
6. Acceso directo anónimo a /cliente/inicio termina en login. Con vendedor autenticado, intentar /cliente/inicio retorna a su dashboard; el vendedor puede abrir /tiendas con shell público. Las sesiones de navegador utilizadas para probar se cerraron.
7. Los smokes HTTP comprobaron catálogo LIVE oculto/progresivo, bloqueo de solicitudes directas a piezas ocultas, disponibilidad compartida, aislamiento, precios del servidor, confirmación idempotente sin pago ni nuevo pedido, conservación de reservas tras cerrar LIVE y QR SVG válido.

No se ejecutaron pagos ni cobros reales. Comprobantes y pedidos se cubren con suites Mongo/Storage simulado. Las pruebas LIVE son simuladas y no habilitan proveedores externos.

## Responsive, comparación visual y accesibilidad

[21 comprobaciones responsive](integracion/ux-ui-04-public/responsive.json): bienvenida, tiendas y catálogo en 360, 390, 430, 768, 1024, 1440 y 1920 px de ancho. Sin desbordamiento horizontal ni botones principales inferiores a 44 px en las superficies medidas. La matriz utiliza 900 px de alto; las capturas móviles y el modal se verificaron adicionalmente a 390×844.

[Auditoría de accesibilidad](integracion/ux-ui-04-public/accessibility.json): una h1 por página; inputs etiquetados; 48 muestras de texto con contraste calculable sin fallos de umbral; se excluyeron fondos fotográficos y elementos con opacidad de revelado, por lo que no constituye certificación global de contraste. Un main en exploración integrada, sin anidación, verificado en producción. [Modal final](integracion/ux-ui-04-public/modal-audit-final.json): cierre 44×44, botones y pestañas ≥44 px, Cancelar 44 px y sin overflow. Foco inicial y Escape comprobados. El recorrido Tab conserva comportamiento nativo; la secuencia exportada incluye una transición a BODY y no se acredita un ciclo continuo con lector de pantalla. No se ejecutó auditoría con lector de pantalla ni se declara certificación WCAG completa.

Capturas sobre datos sintéticos, escritorio 1440×900 y móvil 390×844:

| Vista | Integración | Referencia aprobada |
|---|---|---|
| Bienvenida | [Escritorio](integracion/ux-ui-04-public/integrada-bienvenida-desktop.jpg) · [Móvil](integracion/ux-ui-04-public/integrada-bienvenida-mobile.jpg) | [Escritorio](integracion/ux-ui-04-public/aprobada-bienvenida-desktop.jpg) · [Móvil](integracion/ux-ui-04-public/aprobada-bienvenida-mobile.jpg) |
| Exploración | [Escritorio](integracion/ux-ui-04-public/tiendas-desktop-final.jpg) · [Móvil](integracion/ux-ui-04-public/tiendas-mobile-final.jpg) | [Escritorio privado aprobado](integracion/ux-ui-04-public/aprobada-exploracion-desktop.jpg) · [Móvil](integracion/ux-ui-04-public/aprobada-exploracion-mobile.jpg) |
| Vitrina | [Escritorio](integracion/ux-ui-04-public/integrada-vitrina-desktop.jpg) · [Móvil](integracion/ux-ui-04-public/integrada-vitrina-mobile.jpg) | [Escritorio](integracion/ux-ui-04-public/aprobada-vitrina-desktop.jpg) · [Móvil](integracion/ux-ui-04-public/aprobada-vitrina-mobile.jpg) |
| Flujos | [Apartado móvil](integracion/ux-ui-04-public/apartado-mobile.jpg) · [Mis compras final](integracion/ux-ui-04-public/compras-mobile-final.jpg) | Comparación con los templates aprobados y objetivos táctiles medidos |

Se conservan composición, tipografía y tarjetas aprobadas; la diferencia intencional entre exploración pública y privada es su shell. No se realizaron rediseños ni nuevas portadas/categorías/conteos de tiendas. Los números visibles del catálogo son los cálculos existentes de la vitrina, no un contrato B nuevo.

## PWA, SEO y rendimiento

[PWA de producción](integracion/ux-ui-04-public/pwa-production.json): 62 recursos del manifest con hash SHA-1 verificado, 18 recursos de arranque, dataGroups vacío y API fuera del caché. El service worker fue observado activo y controlando la página. Al detener exclusivamente el preview QA propio, el shell siguió cargando y se presentó el bloqueo comercial por falta de conexión; Reintentar recuperó el directorio tras restaurarlo. Esto ensaya indisponibilidad del origen local, no modo avión ni una red móvil real. DEV/API 3007 permanecieron activos.

SEO: títulos públicos de tiendas, catálogo y login; canonical sin volver/token/query/fragmento; rutas privadas noindex y sin canonical. No se alteró el dominio público declarado ni se desplegó nada para probar indexación remota.

[Mediciones finales](integracion/ux-ui-04-public/performance-final.json) y [resumen/metodología](integracion/ux-ui-04-public/performance-summary.json): build de producción 8c07a7d servido localmente, Chrome 159 sobre Windows, caché caliente, sin throttling de CPU/red, desktop real con viewport móvil simulado. Tres navegaciones y un click real por cohorte; 18 muestras válidas. Cada muestra finaliza antes de cambiar viewport. Se descartó una muestra preliminar cuyo viewport cambió antes de finalizar; las cifras siguientes usan exclusivamente la repetición final homogénea.

| Cohorte (mediana, n=3) | LCP ms | CLS | Latencia INP observada ms |
|---|---:|---:|---:|
| Escritorio · bienvenida | 108 | 0 | 48 |
| Escritorio · tiendas | 84 | 0.0000915 | 32 |
| Escritorio · catálogo | 124 | 0 | 32 |
| Móvil simulado · bienvenida | 88 | 0 | 32 |
| Móvil simulado · tiendas | 88 | 0.0001296 | 24 |
| Móvil simulado · catálogo | 120 | 0 | 32 |

Se usó PerformanceObserver nativo: LCP, ventanas CLS de 1/5 s e interacción Event Timing con durationThreshold=16; no se instalaron Lighthouse, axe ni una biblioteca de telemetría. Referencias del método: [LCP](https://web.dev/articles/lcp), [CLS](https://web.dev/articles/cls), [INP](https://web.dev/articles/inp). **No se aprueban Core Web Vitals de campo**: faltan usuarios reales, distribución p75, carga fría, red/CPU móviles representativas y dispositivos físicos. La observación INP de un click no equivale al INP de sesiones reales largas. Estos resultados locales no sustituyen la medición de Render ni eliminan ese pendiente histórico.

Para reproducir el preview: exportar 2a34a99/frontend con git archive a .local/approved-2a34a99; reutilizar node_modules con lockfile idéntico; ejecutar su scripts/build.cjs; compilar frontend propio con npm --prefix frontend run build; mantener DEV propio activo y ejecutar npm run dev:preview:public. El script comprueba perfil/instancia y proveedores simulados, solo escucha loopback 4307/4308 y solo proxifica a la API DEV propia. qaRun=<identificador> junto con ngsw-bypass=true habilita observación en ese documento; el HTML/manifest PWA normal permanece intacto. Finalizar cada navegación antes de redimensionar. Métricas crudas solo en .local/public-qa, sin contraseñas ni tokens.

## Presupuestos, entorno y pendientes

Build inicial: 495.50 kB bruto (estimación de transferencia Angular 127.52 kB). Presupuestos conservados: inicial 500 kB warning/1 MB error; estilo por componente 8 kB warning/12 kB error. Persisten 11 avisos: inicio-cliente 8.80 kB; cabina-eventos 11.38; live-activo 11.47; productos 10.53; catálogo 11.99; entrega-dialog 8.49; app 8.40; resumen 8.94; dashboard 11.96; pedidos 10.09; admin/usuarios 11.95. Catálogo y otros componentes están cerca del límite de error: revisar tamaño antes de futuras ampliaciones, sin subir límites para ocultarlo.

DEV queda **running** para revisión, con propiedad comprobada por procesos/raíz, health y metadata: Angular 4207, API 3007, control 3008, Mongo 27207; solo loopback. Preview producción 4307 y referencia 4308 también disponibles. SMTP/Storage simulados, OAuth real y captura LIVE real apagados. .env.dev conserva flags por defecto apagados; la marca temporal del ensayo simulado vence el **14/12/2026 a las 03:48:26, Honduras**. El supervisor puede continuar activo después, pero expirarán capacidades del ensayo.

- [Bienvenida DEV](http://127.0.0.1:4207/bienvenida)
- [Tiendas DEV](http://127.0.0.1:4207/tiendas)
- [Vitrina DEV](http://127.0.0.1:4207/catalogo/507f1f77bcf86cd799439101)
- [Login DEV](http://127.0.0.1:4207/login)
- [Preview de producción integrado](http://127.0.0.1:4307/tiendas)

Credenciales sintéticas: consultar el archivo privado .local/dev-access.json del worktree, sin copiarlas al chat. Las fixtures pueden acumular solicitudes/reservas de los smokes; no se modificaron datos ajenos ni se reinicializó ningún entorno existente.

Pendientes: revisión manual conjunta y aprobación antes de integrar a develop; CWV de campo/red móvil/carga fría; evaluación asistiva completa; contrato paginado/presupuesto de resultados de exploración ya señalado en A. Alcance B y UX/UI 04D no iniciados. Sin push, merge a develop o despliegue. Los informes históricos sobrescritos por los runners se restauran; los resultados nuevos quedan en esta carpeta. Consumo entrada/salida/cache, archivos abiertos y tiempo de localización: N/D.
