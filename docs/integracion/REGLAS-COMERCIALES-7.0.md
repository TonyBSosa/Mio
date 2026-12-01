# Reglas comerciales evaluadas — sin migraciones

29/11/2026. Los principios siguientes orientan los incrementos posteriores. El entorno ejecuta las reglas actuales de MIO con datos ficticios; este documento no cambia sus estados ni plazos.

| Regla | Evaluación y propuesta |
|---|---|
| Piezas individuales | Conservar la semántica actual: una pieza, una unidad y un bloqueo vigente. Los pedidos escritos manualmente como texto conservan compatibilidad. |
| Múltiples unidades | Preparar un contrato `inventoryMode`; no añadir stock ni deducirlo de ventas históricas todavía. La evolución necesitará migración y concurrencia probadas. |
| Autoridad única | Los servicios de MIO son la autoridad. Chat, vitrina y captura manual comparten validación, reservas e inventario; no se importan saldos de las POC. |
| Solicitud previa al registro | Identificar emisor externo y negocio sin crear usuario/cliente ficticio. La aceptación retiene inventario aun sin cuenta. La consulta requiere titularidad verificada. |
| Creación de reserva | La aceptación del vendedor inicia una reserva y fija precio/cantidad/vencimiento de forma transaccional. Detectar una intención no acepta ni genera pago. |
| Vencimiento configurable | Mantener un plazo explícito por reserva, capturado al aceptar. La configuración posterior no altera reservas anteriores. MIO hoy tiene 3/7 días; el rango futuro queda por acordar. |
| Confirmación del comprador | Registrar un hito distinto sin borrar ni prolongar automáticamente el vencimiento. Si requiere más tiempo, debe existir una extensión explícita, acotada y auditada. |
| Acumulación | Agrupar por comprador y vendedor, incluso de lives diferentes. Cada línea conserva su precio y vencimiento. No mezclar tiendas ni sumar cantidades en cliente para reservar. |
| Comprobantes | Reutilizar carga validada y revisión privada existentes. No duplicar Storage ni declarar pagado al seleccionar un archivo. |
| Cuenta global | Un comprador MIO para todos los negocios, más relaciones `Cliente` por vendedor. Username actualizable, nunca clave de historial. |
| Teléfono | No obligatorio para solicitar/reservar. Pedirlo posteriormente solo si una modalidad de entrega lo necesita y se acuerda esa regla; WhatsApp no demuestra identidad. |
| Captura manual | Debe funcionar siempre, con TikTok apagado o caído. No introducir un segundo recorrido de inventario para mantenerla. |
| Catálogo completo | Publicar solo datos autorizados del negocio. |
| Catálogo progresivo | Una política backend publica productos seleccionados. No enviar ocultos en HTML/JSON para esconderlos después. |
| Catálogo oculto | Ocultar catálogo público conservando consulta privada de reservas verificadas. |
| Reservas solo chat/ambos | Backend rechaza solicitudes del canal no habilitado, aunque se manipule la interfaz. Ambos canales compiten por el mismo inventario. |

## Estados distintos

Solicitud: pendiente/revisión/rechazada/aceptada. Reserva: activa/expirada/cancelada/consumida. Confirmación: hito del comprador. Pago: pendiente/en revisión/aprobado/rechazado según el ciclo vigente. Entrega: programación y realización independientes del pago.

Esta separación es conceptual. No renombrar estados históricos ni crear enums definitivos sin una tabla de transición y migración compatibles. En MIO, `confirmada` hoy significa reserva aceptada por el vendedor; en la POC `confirmed` significa otro hito y detiene su caducidad. No equipararlos.

## Comprobante en revisión: alternativas pendientes de aprobación

| Alternativa | Ventajas | Costos/riesgos |
|---|---|---|
| A. Mantener el reloj original y liberar al vencer | Inventario no queda bloqueado sin límite | Puede liberarse una pieza pese a existir una transferencia legítima pendiente de revisión. No recomendar liberación ciega. |
| B. Retención de revisión acotada, independiente del vencimiento original | Protege al comprador y obliga a resolver; permite alertas/SLA | Requiere `reviewUntil`, topes y una resolución manual de excepción. Alcanzar ese límite no debe declarar pago ni liberar a ciegas si podría existir dinero recibido. |
| C. Mantener retención hasta decisión del vendedor | Se parece a la protección actual de MIO para comprobante recibido/en revisión | Puede bloquear inventario indefinidamente; necesita alertas, responsable y conciliación. |

Recomendación para evaluar: **B**, conservando `expiresAt` original para auditoría y un plazo de revisión separado; al agotarse, pasar a excepción y revisión humana antes de liberar si hay incertidumbre de pago. No implementar aún. MIO actual protege el comprobante en revisión/recibido contra liberación automática; las pruebas existentes verifican ese comportamiento y 7.0 lo conserva.

Debe acordarse duración de revisión, reenvíos/rechazos, extensión máxima y tratamiento de comprobantes de varias líneas. No introducir retenciones ilimitadas desde la confirmación del comprador ni una pasarela de pagos en este alcance.
