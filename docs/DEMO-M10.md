# Demostración MIO — cinco minutos y cuatro pasos

Guion preparado en M10-C6, no constancia de una presentación realizada. Solo datos
ficticios. El ensayo se hace en DEV propio; demostrar en producción y habilitar
proveedores/comercio requiere autorización específica. No crear cuentas o tocar
pedidos reales para cumplir el guion.

## Preparación privada

El operador comprueba DEV propio, puertos libres y acceso de administrador,
vendedor A y comprador A. El vendedor B/comprador B sirve para pruebas de aislamiento,
no para divulgar sus contraseñas. Usar sesiones de navegador separadas al ensayar
en paralelo; no guardar credenciales en capturas. Tener a mano el manual, la matriz,
los JSON C5/C6 y las ocho capturas, por si el servidor no está disponible.

Elegir una pieza ficticia disponible y un apartado/pedido ficticio ya pagado y
entregado. Revisar el alcance del resumen antes de conciliarlo. La candidata
conserva dos ventas sintéticas de 125 de los intentos C5; no son ingresos reales.
Para un ensayo transaccional completo preparar explícitamente el perfil SIMULATED
autorizado según C5. La sesión de capturas C6 dejó experimentos apagados: no prometer
que el carrito, la captura externa o una nueva confirmación están habilitados.

## Guion cronometrado — 300 segundos

| Tiempo | Mostrar / hacer | Narración y criterio de éxito |
| --- | --- | --- |
| 0:00–0:30 (30 s) | Inicio, nombre del producto y aviso DEV | «MIO organiza piezas únicas, apartados y entregas. El público objetivo son pequeñas tiendas hondureñas; no acreditamos un cliente formal ni resultados comerciales». |
| 0:30–1:15 (45 s) | Vendedor: `/productos`, buscar `VT002`; abrir `/live-activo` | Explicar inventario por tienda y diferencia entre LIVE registrado y conexión real. Localizar código y disponibilidad. La captura de comentarios mostrada en C5 fue simulada. |
| 1:15–2:10 (55 s) | Comprador: vitrina y `/cliente/perfil` → «Mis apartados» | Distinguir solicitud pendiente de reserva aceptada. Mostrar la solicitud propia, precio y plazo. Solo enviar una solicitud nueva si el ensayo autorizado está preparado; de lo contrario, identificar el estado existente como fixture. |
| 2:10–3:20 (70 s) | Vendedor: `/pedidos`, apartado/pedido ficticio ya preparado | Explicar comprobante privado, revisión, aprobación idempotente y pago/entrega independientes. Mostrar estado existente y su entrega. No repetir cobros ni abrir archivos privados reales; la expiración de 60 s está probada en C5, no se finge aquí. |
| 3:20–4:10 (50 s) | Vendedor: `/resumen`, origen directo y periodo correcto | Conciliar venta, pago y entrega; mostrar filtros/CSV y el embudo acumulativo actual. La base de reservas se presenta aparte. No atribuir la venta directa a un LIVE. |
| 4:10–4:40 (30 s) | Admin: `/admin/usuarios`, «Consultar» en una cuenta ficticia | Mostrar capacidades, estado e historial sin ejecutar restricciones. Admin gestiona cuentas, no compras privadas de todas las tiendas. |
| 4:40–5:00 (20 s) | JSON de restauración C6 y matriz | «El formato programado se recuperó en DEV desechable. No acredita sincronización remota ni paquetes reales. Mantuvimos el modelo; el mínimo de 20 sigue NO ACREDITADO». |

Total: 30 + 45 + 55 + 70 + 50 + 30 + 20 = 300 segundos. El guion utiliza estados
preparados y evidencia; no afirma ejecutar los seis flujos completos dentro de
cinco minutos. Su prueba transaccional está en [F1–F6](M10-C5-VERIFICACION.md).
Si una bandera impide escribir, describirla y usar el fixture/captura; no quitar
guardas durante la exposición.

## Recorrido guiado de cuatro pasos

URLs comprobadas en el navegador DEV durante C6, salvo la navegación a pedidos
apoyada en F5/C5 y rutas del código. Funcionan únicamente con DEV activo y cuenta
adecuada; no son URLs productivas verificadas.

| Paso | Rol y URL | Acción / salida esperada |
| --- | --- | --- |
| 1. Acceso y gobierno | Admin: [login](http://127.0.0.1:4207/login) → [cuentas](http://127.0.0.1:4207/admin/usuarios) | Iniciar sesión, buscar una cuenta ficticia, consultar ficha e historial y cerrar sesión. No aplicar restricciones. |
| 2. Preparación de tienda | Vendedor: [productos](http://127.0.0.1:4207/productos) | Buscar `VT002` y mostrar inventario propio. Explicar la cabina y su captura simulada sin conectarse a una red real. |
| 3. Seguimiento del comprador | Comprador: [vitrina ficticia](http://127.0.0.1:4207/catalogo/507f1f77bcf86cd799439101) → [perfil](http://127.0.0.1:4207/cliente/perfil) | «Mis apartados» muestra solicitud, estado, plazo y pedido propio; «Consultar mis compras» advierte si la función experimental está apagada. |
| 4. Cierre comercial | Vendedor: [pedidos](http://127.0.0.1:4207/pedidos) → [resumen](http://127.0.0.1:4207/resumen) | Revisar pago/entrega del fixture, seleccionar origen/periodo, explicar métricas y exportación autorizada. Cerrar sesión. |

En una demostración productiva futura se sustituyen las bases URL y los fixtures
por cuentas de demo autorizadas; antes se repite salud, permisos, proveedores y
recorridos. No sustituir DEV por producción cambiando una URI del simulacro.

## Preguntas para la sustentación

- ¿Por qué MongoDB? Motor aceptado por el docente, agregados existentes y estabilidad;
  los embebidos representan estado del agregado. No se fabrican colecciones por cuota.
- ¿Quién protege los precios y el inventario? Servicios de servidor, transacciones,
  condiciones e índices; la interfaz no es autoridad.
- ¿Qué garantiza la bitácora? Rechazo de edición/borrado por ODM y cierre CAS limitado;
  no almacenamiento inviolable frente a un operador Mongo.
- ¿Qué significa restauración comprobada? Paquete formato 2 sintético, dump/restore
  reales, datos/índices/archivo iguales; sin comprobar una copia remota o un paquete real.
- ¿Qué hizo la IA? Ayudó a auditar, redactar y preparar pruebas; Tony decidió conservar
  el modelo y rechazó entidades artificiales. No se inventan commits o resultados.

Revisar [contenido de presentación](PRESENTACION-CONTENIDO-M10.md),
[pruebas](pruebas.md) y [matriz](M10-MATRIZ-CUMPLIMIENTO.md) antes de ensayar.
