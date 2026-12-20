# MIO — contenido para presentación HTML

Texto preparado en M10-C6, 19/12/2026. Ocho secciones para maquetación posterior;
no es un HTML publicado ni acredita aprobación final. El titular confirmó usar
el segmento objetivo y no atribuir un cliente formal. Identificación pública:
`LEARN-CAP-D03DECFA`. Conservarla en la versión HTML junto con enlaces a
[MIO](https://mio-web.onrender.com) y al
[repositorio](https://github.com/TonyBSosa/Mio), referencias no revalidadas en C6.

## 1. Problema

Las pequeñas tiendas que venden piezas únicas mediante redes sociales necesitan
mantener una relación clara entre el artículo, la persona que lo solicita y el
compromiso de entrega. Durante una transmisión pueden coexistir comentarios,
mensajes privados y anotaciones manuales. Esa dispersión plantea riesgos de
duplicar una asignación, perder el precio acordado o confundir un pedido entregado
con uno cobrado. MIO aborda la organización de esos registros desde la operación
de la tienda.

El problema se presenta como una hipótesis de trabajo para pequeñas tiendas
hondureñas. No se afirma haber medido su frecuencia, costo o reducción mediante
un piloto comercial. Los ejemplos utilizados en esta presentación son ficticios
y permiten explicar el comportamiento del producto sin revelar información de
clientes. Las entrevistas, aceptación de un cliente y utilidad sostenida requieren
validación propia; la existencia de software o pruebas automatizadas no demuestra
por sí sola demanda o disposición a pagar.

## 2. Solución

MIO reúne catálogo, apartados, pedidos, registro de cobro y seguimiento de entrega
en una aplicación web. Cada vendedor opera su tienda; el comprador explora una
vitrina y consulta solicitudes propias, mientras el administrador gestiona el
acceso a las cuentas. La API conserva la autoridad sobre propiedad, disponibilidad,
precios y estados, incluso cuando se manipulan los datos enviados por el navegador.

Una solicitud pendiente expresa interés y todavía no compromete la pieza. Una
aceptación permitida utiliza una transacción para evitar que la misma pieza quede
asignada a dos compromisos. El pago ocurre directamente entre comprador y tienda;
MIO no transfiere dinero ni lo custodia. El comprobante se presenta para revisión
y el vendedor registra el resultado. La entrega se gestiona por separado del
pago, de modo que el sistema pueda representar ambas obligaciones sin confundirlas.
Las funciones condicionadas por entorno se muestran como tales durante la demo.

## 3. Funcionalidades

El vendedor puede mantener su catálogo con códigos propios, precios, categoría y
disponibilidad, localizar productos con búsqueda/filtros/paginación, organizar
clientes y eventos LIVE, y revisar pedidos y apartados. El comprador encuentra
tiendas, consulta disponibilidad y revisa sus solicitudes desde su perfil. La
administración dispone de consulta de cuentas y acciones justificadas, con cuentas
protegidas y trazabilidad administrativa.

Los reportes separan venta registrada, cobro y entrega. El embudo mostrado es una
acumulación de condiciones del estado actual sobre los mismos pedidos, periodo
y origen; no representa una conversión histórica. Las reservas tienen su propia
distribución y no se suman como ventas. La exportación CSV respeta la tienda y
el alcance elegido. La cabina conserva mecanismos de simulación y adaptadores
externos con habilitaciones independientes: un ensayo simulado no demuestra una
conexión real a TikTok ni propiedad de un sujeto externo.

Visual de producto para incorporar como imagen embebida en el HTML:

![Catálogo DEV con búsqueda de una pieza ficticia](evidencias/m10-c6/vendedor-productos-dev.jpg)

## 4. Arquitectura

La presentación utiliza Angular y consume una API Node/Express. Las rutas,
controladores y middlewares resuelven entrada y autorización; los servicios
aplican reglas de negocio y los repositorios/modelos Mongoose trabajan con MongoDB.
Se reutilizan los servicios de inventario, solicitudes, carrito, pedidos y
comprobantes. Las transacciones y los índices contribuyen a evitar duplicados
y a conservar referencias entre documentos.

El modelo mantiene 22 esquemas: 14 entidades de negocio según clasificación
conservadora, tres auxiliares y cinco relacionadas con autenticación. Los objetos
embebidos describen componentes de un agregado y no se cuentan como nuevas
colecciones. El docente aceptó MongoDB sin obligación de motor relacional; esa
decisión no acredita el mínimo académico de 20 entidades, que permanece abierto.
La estructura conserva dependencias de servicios hacia Mongoose/adaptadores:
no se presenta como arquitectura limpia con inversión completa de dependencias.

Los comprobantes permanecen en almacenamiento privado; Mongo conserva sus referencias
y estados. La API autoriza enlaces temporales. Socket.IO utiliza salas privadas
para actualizaciones LIVE. La separación permite explicar responsabilidades, pero
no elimina la necesidad de probar fallos entre servicios y almacenamiento.

## 5. Tecnologías

MIO utiliza Angular 21 y TypeScript en el frontend, Node 24 o superior con Express
en la API, Mongoose y MongoDB para persistencia y Socket.IO para actualizaciones.
Los adaptadores existentes contemplan correo, Storage privado y autenticación
externa. Las dependencias se conservan mediante sus lockfiles; el cierre documental
no actualizó paquetes ni introdujo nuevos proveedores.

Las pruebas se ejecutan con Node Test Runner y el runner Angular. La regresión C5
aprobó los grupos documentados de backend y las 272 pruebas Angular, además del
build. Los seis flujos se comprobaron por HTTP con Mongo real local y proveedores
simulados. C6 añadió una comprobación de recuperación del formato programado usando
un paquete sintético y herramientas oficiales portables: se conservaron datos,
índices y una imagen privada. Ese ensayo no acredita sincronización remota o
restauración de paquetes reales. La instalación y el modo sin conexión PWA en un
dispositivo físico siguen pendientes de verificación.

## 6. Manual de uso resumido

El administrador inicia sesión, busca una cuenta, consulta su ficha y revisa sus
capacidades, estado e historial. Una acción administrativa exige motivo y las
condiciones del servidor; no le concede acceso general a compras privadas de las
tiendas. «Aceptado» en un envío de correo no prueba entrega al buzón.

El vendedor entra a su catálogo, localiza una pieza y revisa sus apartados/pedidos.
En un entorno habilitado puede aceptar solicitudes disponibles y revisar
comprobantes propios. Debe comprobar el pago por el medio externo acordado antes
de aprobarlo, y registrar la entrega cuando ocurra. Para revisar resultados elige
origen y periodo, consulta el embudo del estado actual y exporta el CSV.

El comprador explora una tienda y solicita una pieza disponible. Después revisa
«Mi perfil → Mis apartados» para consultar el estado y las condiciones confirmadas.
Si el carrito experimental está apagado, la ventana de compras lo informa y no
sustituye ese historial local. Cuando se permite adjuntar comprobante, el archivo
debe ser una imagen válida de hasta 5 MB. Los enlaces privados caducan y su
renovación requiere una nueva autorización. Al terminar, cada persona cierra sesión.

Visual del comprador, obtenido en DEV con datos ficticios:

![Vitrina ficticia consultada por el comprador](evidencias/m10-c6/comprador-vitrina-dev.jpg)

## 7. Cliente y segmento objetivo

El segmento objetivo son pequeñas tiendas y emprendimientos hondureños que venden
piezas únicas mediante redes sociales o transmisiones y necesitan ordenar catálogo,
apartados, cobros registrados y entregas. La persona compradora también utiliza la
vitrina y su historial propio. Esta descripción identifica destinatarios previstos;
no constituye una lista de clientes adquiridos o una afirmación de impacto.

Por decisión expresa del titular, la presentación no atribuye el proyecto a una
tienda ni publica el nombre de un contacto potencial como cliente. No hay cliente
formal acreditado en esta entrega. Se requiere una validación posterior con
consentimiento y evidencias de uso para afirmar aceptación comercial. Las tiendas,
personas, correos e importes de las capturas corresponden a fixtures de DEV y no
deben presentarse como testimonios, ingresos o actividad real del mercado.

## 8. Autor y responsabilidad técnica

Tony Sosa es el autor identificado en la visión y el paquete backend del repositorio.
El trabajo de cierre conserva el producto existente y documenta las decisiones
aceptadas, las pruebas ejecutadas y los requisitos pendientes. Se utilizó asistencia
de IA para inspeccionar código y dependencias, redactar documentación, proponer
comprobaciones y preparar ensayos. El autor decidió mantener MongoDB/Mongoose y
rechazó crear colecciones para completar una cuota académica.

Entre las correcciones confirmadas figura impedir edición o borrado de bitácoras
por las vías ODM comprobadas, conservando el cierre administrativo pendiente a
terminal mediante una actualización condicional. Eso no vuelve inviolable la base
frente a un operador con permisos directos. La revisión y sustentación personal
deben explicar esas garantías y sus límites. No se fabrican commits, resultados
comerciales o evidencia productiva para completar la entrega.

Visual administrativo, solo consulta de cuentas sintéticas:

![Panel administrativo DEV con cuentas ficticias](evidencias/m10-c6/administrador-dev.jpg)

La versión HTML final debe conservar estas ocho secciones, superar 700 palabras,
incorporar al menos tres visuales locales con texto alternativo y embeber imágenes
y estilos dentro del único archivo. No cargar scripts, fuentes, CSS o Mermaid desde
servicios externos. La maquetación, publicación, enlace definitivo y validación
del HTML siguen pendientes; este texto no declara cumplidos esos pasos. El token
de propiedad y los enlaces deben quedar visibles. Consultar la
[matriz](M10-MATRIZ-CUMPLIMIENTO.md) y el [guion](DEMO-M10.md) antes de publicar.
