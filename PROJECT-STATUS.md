# Estado compacto de MIO — ajuste de reserva y presentación

## Alcance autorizado

El responsable solicita aproximar la tarjeta de reserva a su imagen de referencia,
retirar el paréntesis sobre la decisión del docente en la presentación y publicar.
Esta instrucción específica autoriza el cambio visual y el despliegue frontend;
no amplía reglas de negocio, permisos o integraciones.

Worktree propio .worktrees/reserva-presentacion, rama codex/reserva-presentacion,
creado desde origin/develop 0ab5834. Checkout principal/cambios ajenos y demás
worktrees preservados. M10 ya fue integrado por PR #32; no reaplicar su rama antigua.
La base conserva TK-02/TK-03 y la limpieza documental aprobada. Main independiente.

## Cambios y verificación

Tarjeta: estado arriba, producto/importe destacados, total identificado, bloque
crema con comprobante/vencimiento y acciones al pie; adaptación a ancho reducido.
Mantiene estados de revisión/rechazo, fechas/importes del servidor y confirmación
explícita del cobro. Registrar cobro externo sigue limitado a reservas LIVE
confirmadas por el contrato existente; no se habilita para vitrina por CSS.

La fila Base de datos ya está corregida en la base Git: MongoDB y Mongoose.
Render volvió posteriormente a b00741f, que conserva el paréntesis; el nuevo build
incluye la corrección. SHA256 HTML c6877f8b5f7d7f078bbc36a676cfc5de1319b79792721d0e1daa176e3886ffa4;
comparación exacta con b00741f salvo ese paréntesis y manifiesto coincidente.

278 Angular aprobadas, incluidas cuatro pruebas DOM nuevas de estados/acciones.
Build:deploy correcto, 11 avisos CSS previos y presupuesto sin aumentar. Primer
build superó el límite de Pedidos: estilos consolidados en el bloque global
existente, retirando duplicados locales. 62 recursos PWA íntegros, cero dataGroups,
API sin caché y presentación fuera del worker. Revisión visual en Chrome del DOM
Angular con fixtures ficticios, escritorio y ancho reducido mediante zoom 400%;
no es una prueba física móvil ni un flujo productivo. DEV propio detenido.
Graphify auxiliar: hash AST de Pedidos coincide; referencias contrastadas con código.

## Publicación y rollback

Baseline Render leído: web b00741f / dep-dcjt29k0916s73bvlj00;
API b00741f / dep-dcjt2om1egvs73cq0vl0. Publicar solo web, conservar API,
configuración, flags, datos y almacenamiento. Reconfirmar Live y Auto-Deploy antes
de desplegar; rama/PR/CI deben quedar publicados y aprobados. Rollback web al
artefacto/SHA registrado, sujeto a retención; alternativa reconstruir el SHA exacto.
Sin restauración de DB. Evidencia: docs/integracion/ui-reserva-presentacion.json.

Siguiente paso: publicar rama/PR a develop, verificar CI, integrar y desplegar el
SHA autorizado; comprobar HTTPS/HTML/hash/recursos y registrar los resultados reales.
No iniciar otros incrementos o pruebas con escrituras sobre datos comerciales.
Mínimo académico 20 NO ACREDITADO; proveedores reales, PWA física y recuperación
operativa de paquetes reales conservan sus salvedades. Consumo real: N/D.
